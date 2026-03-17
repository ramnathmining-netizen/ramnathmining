import os
import requests as _requests
from typing import Optional
from pydantic import BaseModel
from app.weighbridge import read_weight
from sqlalchemy.orm import Session
from fastapi import FastAPI, Depends, HTTPException
from app.database import SessionLocal, engine

from app import models, schemas, crud
from app.material_api import router as material_router

from fastapi.middleware.cors import CORSMiddleware
from app.auth_api import router as auth_router  # ✅ Corrected import path
models.Base.metadata.create_all(bind=engine)

app = FastAPI(title="Mining Gate Automation")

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
@app.post("/vehicles/register", response_model=schemas.VehicleResponse)
def register_vehicle(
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
    return {
        "vehicle_id":       vehicle.vehicle_id,
        "plate_number":     vehicle.plate_number,
        "transporter_name": vehicle.transporter_name,
        "owner_name":       vehicle.owner_name,
        "owner_mobile":     vehicle.owner_mobile,
        "number_of_tyres":  vehicle.number_of_tyres,
    }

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
            plate_number        = vehicle.plate_number      if vehicle else None,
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
            truck_type          = getattr(txn, "truck_type", "REGISTERED"),
            is_registered       = getattr(vehicle, "is_registered", True) if vehicle else True,
            number_of_tyres     = vehicle.number_of_tyres if vehicle else None,
        ))
    return result

############################# Dummy Weighbridge API //////////////
@app.post("/weighbridge/record")
def record_weight(
    transaction_id: int,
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



# ── Fast2SMS ──────────────────────────────────────────────────────────────────
FAST2SMS_KEY = os.getenv("FAST2SMS_API_KEY", "")

def _send_sms(mobile: str, message: str) -> bool:
    if not FAST2SMS_KEY:
        print("❌ FAST2SMS_API_KEY not set in .env"); return False
    try:
        clean = mobile.strip().replace(" ","").replace("-","")
        if clean.startswith("+91"): clean = clean[3:]
        elif clean.startswith("91") and len(clean)==12: clean = clean[2:]
        clean = clean[-10:]
        r = _requests.post("https://www.fast2sms.com/dev/bulkV2",
            headers={"authorization": FAST2SMS_KEY, "Content-Type": "application/json"},
            json={"route":"q","message":message,"language":"english","flash":0,"numbers":clean},
            timeout=15)
        result = r.json()
        if result.get("return") is True:
            print(f"✅ SMS sent to {clean}"); return True
        print(f"❌ Fast2SMS: {result.get('message', result)}"); return False
    except Exception as e:
        print(f"❌ SMS error: {e}"); return False

def _slip_msg(txn, vehicle) -> str:
    net_kg = abs(txn.net_weight) if txn.net_weight else 0
    amt    = f"Rs.{txn.total_amount:,.2f}" if txn.total_amount else "Pending"
    date   = txn.exit_time.strftime("%d/%m/%Y %H:%M") if txn.exit_time else "-"
    return (
        f"Ramnath Mining - Weighment Slip\n"
        f"RST#{str(txn.transaction_id).zfill(4)} | {date}\n"
        f"Vehicle : {vehicle.plate_number if vehicle else '-'}\n"
        f"Material: {txn.material_type or '-'}\n"
        f"Net Wt  : {net_kg:,.0f} kg\n"
        f"Amount  : {amt}\n"
        f"Payment : {txn.payment_mode or '-'}\n"
        f"Dest    : {txn.destination_place or '-'}\n"
        f"Thank you - Ramnath Mining"
    )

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

@app.patch("/transactions/{transaction_id}/slip-details")
def save_slip_details(transaction_id: int, data: SlipDetails, db: Session = Depends(get_db)):
    txn = db.query(models.Transaction).filter(
        models.Transaction.transaction_id == transaction_id
    ).first()
    if not txn:
        raise HTTPException(status_code=404, detail="Transaction not found")
    if data.royalty_number    is not None: txn.royalty_number    = data.royalty_number
    if data.royalty_weight    is not None: txn.royalty_weight    = data.royalty_weight
    if data.destination_place is not None: txn.destination_place = data.destination_place
    if data.payment_mode      is not None: txn.payment_mode      = data.payment_mode
    if data.payment_status    is not None: txn.payment_status    = data.payment_status
    if data.rst_number        is not None: setattr(txn, "rst_number",      data.rst_number)
    if data.driver_amount     is not None: setattr(txn, "driver_amount",   data.driver_amount)
    if data.weighing_charge   is not None: setattr(txn, "weighing_charge", data.weighing_charge)

    # ── Auto-calculate royalty from royalty_rates (material_id + tyre_count) ──
    vehicle    = db.query(models.Vehicle).filter(models.Vehicle.vehicle_id == txn.vehicle_id).first()
    tyre_count = vehicle.number_of_tyres if vehicle else None
    mat        = db.query(models.Material).filter(models.Material.material_name == txn.material_type).first() if txn.material_type else None
    if mat and tyre_count:
        rr = db.query(models.RoyaltyRate).filter(
            models.RoyaltyRate.material_id == mat.material_id,
            models.RoyaltyRate.tyre_count  == tyre_count,
        ).first()
        if rr:
            royalty_wt = data.royalty_weight if data.royalty_weight is not None else getattr(txn, "royalty_weight", None)
            setattr(txn, "royalty_rate", rr.rate_per_kg)
            if royalty_wt:
                setattr(txn, "royalty_amount", round(rr.rate_per_kg * royalty_wt, 2))

    db.commit()
    return {"status": "saved", "transaction_id": transaction_id}

# ── SMS notify ────────────────────────────────────────────────────────────────
class SMSRequest(BaseModel):
    transaction_id: int
    mobile: Optional[str] = None

@app.post("/notify/slip-whatsapp")
def notify_sms(req: SMSRequest, db: Session = Depends(get_db)):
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
    ok = _send_sms(mobile, _slip_msg(txn, vehicle))
    if not ok:
        raise HTTPException(status_code=502, detail="SMS send failed — check FAST2SMS_API_KEY")
    return {"status": "sms_sent", "to": mobile}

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
def delete_user(user_id: int, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    db.delete(user); db.commit()
    return {"status": "deleted"}

@app.patch("/users/{user_id}/password")
def reset_user_password(user_id: int, data: PasswordResetSchema, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.password_hash = data.password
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