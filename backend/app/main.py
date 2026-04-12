import os
import base64
from fpdf import FPDF
import requests as _requests
from typing import Optional
from pydantic import BaseModel
from datetime import datetime
from app.weighbridge import read_weight
from app.services.weighbridge_service import auto_entry_weight
from sqlalchemy.orm import Session
from fastapi import FastAPI, Depends, HTTPException
from app.database import SessionLocal, engine

from app import models, schemas, crud
from app.sync_manager import push_pending_syncs, pull_supabase_updates, prune_images
from app.material_api import router as material_router
import asyncio
from contextlib import asynccontextmanager

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Start background tasks
    loop = asyncio.get_event_loop()
    
    async def sync_loop():
        while True:
            await asyncio.sleep(60) # Heartbeat
            try:
                # Run sync in threadpool so it doesn't block async event loop
                loop.run_in_executor(None, push_pending_syncs)
                loop.run_in_executor(None, pull_supabase_updates)
                loop.run_in_executor(None, prune_images)
            except Exception as e:
                print(f"Sync Loop Error: {e}")

    task = asyncio.create_task(sync_loop())
    yield
    # Shutdown
    task.cancel()

from fastapi.middleware.cors import CORSMiddleware
from app.auth_api import router as auth_router  # ✅ Corrected import path
models.Base.metadata.create_all(bind=engine)

app = FastAPI(title="Mining Gate Automation", lifespan=lifespan)

# ✅ 1. ADD CORS MIDDLEWARE (Required for React Login)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In production, replace with your frontend URL
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Dependency: DB session
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

@app.get("/")
def root():
    return {"status": "Backend running successfully"}

############################### Vehicle API //////////////

class VehicleCreateBody(BaseModel):
    plate_number:     str
    transporter_name: Optional[str] = None
    owner_name:       Optional[str] = None
    owner_mobile:     Optional[str] = None
    number_of_tyres:  Optional[int] = None

class VehicleUpdateBody(BaseModel):
    transporter_name: Optional[str] = None
    owner_name:       Optional[str] = None
    owner_mobile:     Optional[str] = None
    number_of_tyres:  Optional[int] = None

def _vehicle_dict(v) -> dict:
    return {
        "vehicle_id":       v.vehicle_id,
        "plate_number":     v.plate_number,
        "transporter_name": v.transporter_name,
        "owner_name":       v.owner_name,
        "owner_mobile":     v.owner_mobile,
        "number_of_tyres":  v.number_of_tyres,
        "is_registered":    getattr(v, "is_registered", True),
        "created_at":       v.created_at.isoformat() if getattr(v, "created_at", None) else None,
    }

# ── GET all vehicles (used by Fleet Registration table) ──────────────────────
@app.get("/vehicles")
def get_all_vehicles(db: Session = Depends(get_db)):
    vehicles = db.query(models.Vehicle).order_by(models.Vehicle.vehicle_id.desc()).all()
    return [_vehicle_dict(v) for v in vehicles]

# ── POST /vehicles — register new vehicle (used by Fleet Registration form) ──
@app.post("/vehicles")
def register_vehicle_new(data: VehicleCreateBody, db: Session = Depends(get_db)):
    plate = data.plate_number.strip().upper().replace(" ", "").replace("-", "")
    existing = db.query(models.Vehicle).filter(models.Vehicle.plate_number == plate).first()
    if existing:
        raise HTTPException(status_code=400, detail=f"Vehicle {plate} is already registered")
    v = models.Vehicle(
        plate_number     = plate,
        transporter_name = data.transporter_name,
        owner_name       = data.owner_name,
        owner_mobile     = data.owner_mobile,
        number_of_tyres  = data.number_of_tyres,
    )
    db.add(v); db.commit(); db.refresh(v)

    # ── Also create a transaction entry (vehicle just arrived at gate) ────────
    txn = models.Transaction(
        vehicle_id     = v.vehicle_id,
        entry_time     = datetime.utcnow(),
        status         = "IN",
        barrier_opened = True,
        truck_type     = "REGISTERED",
        payment_status = "PENDING",
    )
    db.add(txn); db.commit(); db.refresh(txn)

    # Auto-record entry weight from weighbridge
    try:
        auto_entry_weight(txn.transaction_id)
    except Exception as e:
        print(f"[Register] Entry weight non-fatal: {e}")

    return _vehicle_dict(v)

from uuid import UUID

# ── PUT /vehicles/{id} — update vehicle details ───────────────────────────────
@app.put("/vehicles/{vehicle_id}")
def update_vehicle(vehicle_id: UUID, data: VehicleUpdateBody, db: Session = Depends(get_db)):
    v = db.query(models.Vehicle).filter(models.Vehicle.vehicle_id == vehicle_id).first()
    if not v:
        raise HTTPException(status_code=404, detail="Vehicle not found")
    if data.transporter_name is not None: v.transporter_name = data.transporter_name
    if data.owner_name       is not None: v.owner_name       = data.owner_name
    if data.owner_mobile     is not None: v.owner_mobile     = data.owner_mobile
    if data.number_of_tyres  is not None: v.number_of_tyres  = data.number_of_tyres
    v.sync_status = "PENDING"
    db.commit(); db.refresh(v)
    return _vehicle_dict(v)

# ── DELETE /vehicles/{id} ─────────────────────────────────────────────────────
@app.delete("/vehicles/{vehicle_id}")
def delete_vehicle(vehicle_id: UUID, db: Session = Depends(get_db)):
    v = db.query(models.Vehicle).filter(models.Vehicle.vehicle_id == vehicle_id).first()
    if not v:
        raise HTTPException(status_code=404, detail="Vehicle not found")
    v.sync_status_deleted = True # Ideally would delete remotely, for now just local delete
    db.delete(v); db.commit()
    return {"status": "deleted", "vehicle_id": vehicle_id}

# ── Legacy endpoints kept for backward compatibility ──────────────────────────
@app.post("/vehicles/register", response_model=schemas.VehicleResponse)
def register_vehicle_legacy(
    vehicle: schemas.VehicleCreate,
    db: Session = Depends(get_db)
):
    return crud.create_vehicle(db, vehicle.plate_number)

@app.get("/vehicles/lookup/{plate_number}")
def lookup_vehicle(plate_number: str, db: Session = Depends(get_db)):
    plate = plate_number.strip().upper().replace(" ", "").replace("-", "")
    vehicle = db.query(models.Vehicle).filter(
        models.Vehicle.plate_number == plate
    ).first()
    if not vehicle:
        raise HTTPException(status_code=404, detail=f"Vehicle {plate} not found")
    return _vehicle_dict(vehicle)

############################# Transaction API //////////////
@app.post("/transactions/entry", response_model=schemas.TransactionResponse)
def vehicle_entry(
    data: schemas.TransactionEntry,
    db: Session = Depends(get_db)
):
    txn = crud.create_entry(db, data.plate_number)
    if not txn:
        return {"error": "Vehicle not found or already inside"}
    return txn

@app.post("/transactions/exit", response_model=schemas.TransactionResponse)
def vehicle_exit(
    data: schemas.TransactionExit,
    db: Session = Depends(get_db)
):
    txn = crud.create_exit(db, data.plate_number)
    if not txn:
        return {"error": "No active entry found"}
    return txn
#added by person B
@app.get("/transactions", response_model=list[schemas.TransactionResponse])
def read_transactions(
    skip: int = 0,
    limit: int = 200,
    db: Session = Depends(get_db)
):
    # Query ORM objects directly — never use crud here to avoid dict returns
    txns = (
        db.query(models.Transaction)
        .order_by(models.Transaction.transaction_id.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )
    result = []
    for txn in txns:
        vehicle = db.query(models.Vehicle).filter(
            models.Vehicle.vehicle_id == txn.vehicle_id
        ).first()
        result.append(schemas.TransactionResponse(
            transaction_id      = txn.transaction_id,
            plate_number        = vehicle.plate_number      if vehicle else getattr(txn, "plate_number", None),
            transporter_name    = vehicle.transporter_name  if vehicle else None,
            owner_name          = vehicle.owner_name        if vehicle else None,
            owner_mobile        = vehicle.owner_mobile      if vehicle else None,
            entry_weight        = txn.entry_weight,
            exit_weight         = txn.exit_weight,
            net_weight          = txn.net_weight,
            status              = txn.status,
            material_type       = txn.material_type,
            entry_material_type = getattr(txn, "entry_material_type", None),
            exit_material_type  = getattr(txn, "exit_material_type",  None),
            rate_per_kg         = txn.rate_per_kg,
            total_amount        = txn.total_amount,
            total_amount_final  = getattr(txn, "total_amount_final", None),
            payment_mode        = txn.payment_mode,
            payment_status      = txn.payment_status,
            entry_time          = txn.entry_time.strftime("%Y-%m-%dT%H:%M:%S") if txn.entry_time else None,
            exit_time           = txn.exit_time.strftime("%Y-%m-%dT%H:%M:%S")  if txn.exit_time  else None,
            royalty_number      = str(txn.royalty_number)  if txn.royalty_number else None,
            royalty_weight      = getattr(txn, "royalty_weight",    None),
            lease_name          = getattr(txn, "lease_name",        None),
            destination_place   = getattr(txn, "destination_place", None),
            rst_number          = getattr(txn, "rst_number",        None),
            royalty_rate        = float(txn.royalty_rate)    if getattr(txn, "royalty_rate",    None) else None,
            royalty_amount      = float(txn.royalty_amount)  if getattr(txn, "royalty_amount",  None) else None,
            driver_amount       = float(txn.driver_amount)   if getattr(txn, "driver_amount",   None) else None,
            weighing_charge     = float(txn.weighing_charge) if getattr(txn, "weighing_charge", None) else None,
            truck_type          = getattr(txn, "truck_type", "REGISTERED") if vehicle else "NOT REGISTERED",
            is_registered       = getattr(vehicle, "is_registered", True) if vehicle else False,
            number_of_tyres     = vehicle.number_of_tyres if vehicle else None,
        ))
    return result

############################# Dummy Weighbridge API //////////////
@app.post("/weighbridge/record")
def record_weight(
    transaction_id: UUID,
    mode: str,
    db: Session = Depends(get_db)
):
    print("🔍 Weighbridge API called")
    txn = crud.get_transaction(db, transaction_id)

    if not txn:
        raise HTTPException(status_code=404, detail="Transaction not found")

    weight = read_weight()

    if mode.upper() == "ENTRY":
        txn.entry_weight = weight
    elif mode.upper() == "EXIT":
        txn.exit_weight = weight
        txn.net_weight = txn.exit_weight - txn.entry_weight
    else:
        raise HTTPException(status_code=400, detail="Invalid mode")

    if mode.upper() == "EXIT":
        if txn.entry_weight is None:
            raise HTTPException(
                    status_code=400,
                    detail="Entry weight not recorded yet"
            )

    txn.sync_status = "PENDING"
    db.commit()
    db.refresh(txn)

    return {
        "transaction_id": txn.transaction_id,
        "entry_weight": txn.entry_weight,
        "exit_weight": txn.exit_weight,
        "net_weight": txn.net_weight
        
    }

############################### Barrier API ######################################
from app.barrier import open_barrier, close_barrier

@app.post("/barrier/open")
def barrier_open():
    open_barrier()
    return {"status": "OPENED"}

@app.post("/barrier/close")
def barrier_close():
    close_barrier()
    return {"status": "CLOSED"}

######################### Register Routers ################################



# ── WAHA (WhatsApp HTTP API) ──────────────────────────────────────────────────
WAHA_URL = os.getenv("WAHA_URL", "http://localhost:3000")
WAHA_SESSION = os.getenv("WAHA_SESSION", "default")
WAHA_API_KEY = os.getenv("WAHA_API_KEY", "ramnath123")

def _send_whatsapp_waha(mobile: str, message: str) -> bool:
    try:
        clean = mobile.strip().replace(" ","").replace("-","").replace("+","")
        if len(clean) == 10:
            clean = "91" + clean
        
        chat_id = f"{clean}@c.us"
        
        payload = {
            "chatId": chat_id,
            "text": message,
            "session": WAHA_SESSION
        }
        
        r = _requests.post(f"{WAHA_URL}/api/sendText",
            headers={
                "Content-Type": "application/json",
                "X-Api-Key": WAHA_API_KEY
            },
            json=payload,
            timeout=15)
            
        if r.status_code in [200, 201]:
            print(f"✅ WhatsApp sent via WAHA to {chat_id}")
            return True
        else:
            print(f"❌ WAHA Error (Status {r.status_code}): {r.text}")
            return False
            
    except Exception as e:
        print(f"❌ WAHA request error: {e}")
        return False

def _slip_msg(txn, vehicle) -> str:
    net_kg = abs(txn.net_weight) if txn.net_weight else 0
    amt    = f"Rs.{txn.total_amount:,.2f}" if txn.total_amount else "Pending"
    date   = txn.exit_time.strftime("%d/%m/%Y %H:%M") if txn.exit_time else "-"
    return (
        f"Ramnath Mining - Weighment Slip\n"
        f"Slip No : {str(txn.transaction_id).zfill(4)} | {date}\n"
        f"RST No  : {txn.rst_number or '-'}\n"
        f"Vehicle : {vehicle.plate_number if vehicle else '-'}\n"
        f"Material: {txn.material_type or '-'}\n"
        f"Net Wt  : {net_kg:,.0f} kg\n"
        f"Amount  : {amt}\n"
        f"Payment : {txn.payment_mode or '-'}\n"
        f"Dest    : {txn.destination_place or '-'}\n"
        f"Thank you - Ramnath Mining"
    )

def _generate_slip_pdf(txn, vehicle) -> str:
    pdf = FPDF()
    pdf.add_page()
    pdf.set_font("Arial", size=12)
    pdf.cell(200, 10, txt="Ramnath Mining - Weighment Slip", ln=True, align='C')
    pdf.ln(10)
    
    date = txn.exit_time.strftime("%d/%m/%Y %H:%M") if txn.exit_time else "-"
    net_kg = abs(txn.net_weight) if txn.net_weight else 0
    amt = f"Rs.{txn.total_amount:,.2f}" if txn.total_amount else "Pending"
    
    pdf.cell(100, 10, txt=f"Slip No: {str(txn.transaction_id).zfill(4)}", ln=False)
    pdf.cell(100, 10, txt=f"Date: {date}", ln=True)
    pdf.cell(100, 10, txt=f"RST No: {txn.rst_number or '-'}", ln=False)
    pdf.cell(100, 10, txt=f"Vehicle No: {vehicle.plate_number if vehicle else '-'}", ln=True)
    pdf.cell(100, 10, txt=f"Material: {txn.material_type or '-'}", ln=False)
    pdf.cell(100, 10, txt=f"Net Weight: {net_kg:,.0f} kg", ln=True)
    pdf.cell(100, 10, txt=f"Amount: {amt}", ln=True)
    pdf.cell(100, 10, txt=f"Payment Mode: {txn.payment_mode or '-'}", ln=False)
    pdf.cell(100, 10, txt=f"Destination: {txn.destination_place or '-'}", ln=True)
    
    pdf.ln(20)
    pdf.cell(200, 10, txt="Thank you - Ramnath Mining", ln=True, align='C')
    
    temp_path = f"temp_slip_{txn.transaction_id}.pdf"
    pdf.output(temp_path)
    return temp_path

def _send_whatsapp_pdf_waha(mobile: str, pdf_path: str) -> bool:
    try:
        clean = mobile.strip().replace(" ","").replace("-","").replace("+","")
        if len(clean) == 10:
            clean = "91" + clean
        
        chat_id = f"{clean}@c.us"
        
        with open(pdf_path, "rb") as f:
            pdf_b64 = base64.b64encode(f.read()).decode('utf-8')
            
        file_data = f"data:application/pdf;base64,{pdf_b64}"
        
        payload = {
            "session": WAHA_SESSION,
            "chatId": chat_id,
            "file": file_data,
            "fileName": os.path.basename(pdf_path),
            "caption": "Please find attached your weighment slip."
        }
        
        r = _requests.post(f"{WAHA_URL}/api/sendFile",
            headers={
                "Content-Type": "application/json",
                "X-Api-Key": WAHA_API_KEY
            },
            json=payload,
            timeout=25)
            
        if r.status_code in [200, 201]:
            print(f"✅ WhatsApp PDF sent via WAHA to {chat_id}")
            return True
        else:
            print(f"❌ WAHA PDF Error (Status {r.status_code}): {r.text}")
            return False
            
    except Exception as e:
        print(f"❌ WAHA PDF request error: {e}")
        return False

# ── Slip details PATCH ────────────────────────────────────────────────────────
class SlipDetails(BaseModel):
    royalty_number:    Optional[str]   = None
    royalty_weight:    Optional[float] = None
    destination_place: Optional[str]   = None
    payment_mode:      Optional[str]   = None
    payment_status:    Optional[str]   = None
    rst_number:        Optional[str]   = None
    driver_amount:     Optional[float] = None
    weighing_charge:   Optional[float] = None
    # User-entered rates from Receipt form
    royalty_rate:      Optional[float] = None
    royalty_amount:    Optional[float] = None
    rate_per_kg:       Optional[float] = None
    total_amount:      Optional[float] = None
    total_amount_final:Optional[float] = None
    exit_material_id:  Optional[UUID]   = None
    lease_name:        Optional[str]   = "ramnath"

@app.patch("/transactions/{transaction_id}/slip-details")
def save_slip_details(transaction_id: UUID, data: SlipDetails, db: Session = Depends(get_db)):
    txn = db.query(models.Transaction).filter(
        models.Transaction.transaction_id == transaction_id
    ).first()
    if not txn:
        raise HTTPException(status_code=404, detail="Transaction not found")
    
    vehicle = db.query(models.Vehicle).filter(models.Vehicle.vehicle_id == txn.vehicle_id).first()
    if vehicle and vehicle.number_of_tyres is not None:
        txn.truck_type = str(vehicle.number_of_tyres)
        
    if data.royalty_number    is not None: txn.royalty_number    = data.royalty_number
    if data.royalty_weight    is not None: txn.royalty_weight    = data.royalty_weight
    if data.destination_place is not None: txn.destination_place = data.destination_place
    if data.payment_mode      is not None: txn.payment_mode      = data.payment_mode
    if data.payment_status    is not None: txn.payment_status    = data.payment_status
    if data.rst_number        is not None: setattr(txn, "rst_number",      data.rst_number)
    if data.driver_amount     is not None: setattr(txn, "driver_amount",   data.driver_amount)
    if data.weighing_charge   is not None: setattr(txn, "weighing_charge", data.weighing_charge)
    if data.rate_per_kg       is not None: txn.rate_per_kg  = data.rate_per_kg
    if data.total_amount      is not None: txn.total_amount = data.total_amount
    if data.total_amount_final is not None: txn.total_amount_final = data.total_amount_final
    if data.exit_material_id  is not None: txn.exit_material_id = data.exit_material_id
    if data.lease_name        is not None: txn.lease_name   = data.lease_name
    if data.royalty_rate      is not None: txn.royalty_rate = data.royalty_rate
    if data.royalty_amount    is not None: txn.royalty_amount = data.royalty_amount

    txn.sync_status = "PENDING"
    db.commit()
    return {"status": "saved", "transaction_id": transaction_id}

# ── SMS notify ────────────────────────────────────────────────────────────────
class SMSRequest(BaseModel):
    transaction_id: UUID
    mobile: Optional[str] = None

@app.post("/notify/slip-whatsapp")
def notify_whatsapp(req: SMSRequest, db: Session = Depends(get_db)):
    txn = db.query(models.Transaction).filter(
        models.Transaction.transaction_id == req.transaction_id
    ).first()
    if not txn:
        raise HTTPException(status_code=404, detail="Transaction not found")
    vehicle = db.query(models.Vehicle).filter(
        models.Vehicle.vehicle_id == txn.vehicle_id
    ).first()
    mobile = req.mobile or (vehicle.owner_mobile if vehicle else None)
    if not mobile:
        raise HTTPException(status_code=400, detail="No mobile number for this vehicle")
    
    ok = _send_whatsapp_waha(mobile, _slip_msg(txn, vehicle))
    if not ok:
        raise HTTPException(status_code=502, detail="WhatsApp text send failed")
        
    # PDF generation / sending removed per user request
        
    return {"status": "whatsapp_sent", "to": mobile}

# ── Change Password (client self-service) ────────────────────────────────────
class ChangePasswordRequest(BaseModel):
    username:     str
    old_password: str
    new_password: str

@app.post("/auth/change-password")
def change_password(data: ChangePasswordRequest, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.username == data.username).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user.password_hash != data.old_password:
        raise HTTPException(status_code=401, detail="Current password is incorrect")
    if len(data.new_password) < 4:
        raise HTTPException(status_code=400, detail="Password must be at least 4 characters")
    user.password_hash = data.new_password
    db.commit()
    return {"status": "password changed"}

# ── User Management endpoints ─────────────────────────────────────────────────
class UserCreateSchema(BaseModel):
    full_name:        Optional[str] = None
    transporter_name: Optional[str] = None
    mobile_number:    Optional[str] = None
    username:         str
    password:         str
    role_name:        str = "client"

class PasswordResetSchema(BaseModel):
    password: str

@app.get("/users")
def get_all_users(db: Session = Depends(get_db)):
    users = db.query(models.User).order_by(models.User.created_at.desc()).all()
    result = []
    for u in users:
        result.append({
            "id":               u.id,
            "username":         u.username,
            "full_name":        u.full_name              or "—",
            "transporter_name": u.transporter_name       or "—",
            "mobile_number":    getattr(u, "mobile_number", None) or "—",
            "role":             u.role.role_name if u.role else "—",
            "created_at":       u.created_at.strftime("%d/%m/%Y %H:%M") if u.created_at else "—",
        })
    return result

@app.post("/users")
def create_user(data: UserCreateSchema, db: Session = Depends(get_db)):
    if db.query(models.User).filter(models.User.username == data.username).first():
        raise HTTPException(status_code=400, detail="Username already exists")
    role = db.query(models.Role).filter(models.Role.role_name == data.role_name).first()
    if not role:
        raise HTTPException(status_code=400, detail=f"Role '{data.role_name}' not found")
    user = models.User(
        username         = data.username,
        password_hash    = data.password,
        role_id          = role.id,
        full_name        = data.full_name,
        transporter_name = data.transporter_name,
    )
    if hasattr(models.User, "mobile_number"):
        user.mobile_number = data.mobile_number
    db.add(user); db.commit(); db.refresh(user)
    return {"status": "created", "id": user.id, "username": user.username}

@app.delete("/users/{user_id}")
def delete_user(user_id: UUID, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.sync_status_deleted = True
    db.delete(user); db.commit()
    return {"status": "deleted"}

@app.patch("/users/{user_id}/password")
def reset_user_password(user_id: UUID, data: PasswordResetSchema, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.password_hash = data.password
    user.sync_status = "PENDING"
    db.commit()
    return {"status": "password updated"}

from app.anpr import router as anpr_router
app.include_router(anpr_router)

from app.entry import router as entry_router
app.include_router(entry_router)

from app.weighbridge_api import router as weighbridge_router
app.include_router(weighbridge_router)

from app.weight import router as weight_router
app.include_router(weight_router)

app.include_router(material_router)

from app.owner_api import router as owner_router
app.include_router(owner_router)

from app.report_api import router as report_router
app.include_router(report_router)

# ✅ 2. REGISTER AUTH ROUTER (Keep this at the bottom with others) person B
#app.include_router(auth_api.router)

app.include_router(auth_router)