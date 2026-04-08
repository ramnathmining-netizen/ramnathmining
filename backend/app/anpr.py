# backend/app/anpr.py
import cv2
import requests
import time
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks, UploadFile, File
from sqlalchemy.orm import Session
from pydantic import BaseModel
from datetime import datetime, timedelta
import os, uuid, shutil, re
from app.database import get_db
from app import models
from app.services.weighbridge_service import auto_entry_weight, auto_exit_weight
from app.barrier import open_barrier_hardware
from app.supabase_client import supabase

router = APIRouter(prefix="/anpr", tags=["ANPR"])

# Use the RTSP URL of the camera you want to use for ANPR
# CP Plus: rtsp://admin:Ramnath%402026@192.168.1.250:554/video/live?channel=1&subtype=0
# Tapo: rtsp://vaibhavgupta2103@gmail.com:Vug%402103@192.168.1.105:554/stream1
ANPR_CAMERA_RTSP = "rtsp://admin:Ramnath_2026@192.168.1.250:554/video/live?channel=1&subtype=0"

AI_SERVICE_URL = "http://127.0.0.1:8001/detect-plate"
IMAGE_DIR = "anpr_images"

CONFIDENCE_THRESHOLD = 0.55
INDIAN_PLATE_REGEX = r"^[A-Z]{2}\d{2}[A-Z]{1,2}\d{4}$"

os.makedirs(IMAGE_DIR, exist_ok=True)

# =====================================================
# UTILITIES
# =====================================================

def save_image(file: UploadFile) -> str:
    filename = f"{uuid.uuid4().hex}.jpg"
    path = os.path.join(IMAGE_DIR, filename)
    with open(path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    return path

def normalize_plate(plate: str) -> str:
    return plate.replace(" ", "").replace("-", "").upper()

def is_valid_indian_plate(plate: str) -> bool:
    return bool(re.match(INDIAN_PLATE_REGEX, plate))

def call_ai_service(image_path: str) -> dict:
    with open(image_path, "rb") as f:
        response = requests.post(
            AI_SERVICE_URL,
            files={"file": f},
            timeout=60
        )

    if response.status_code != 200:
        raise HTTPException(status_code=400, detail="AI service failed")

    result = response.json()
    print("🔍 AI RAW RESPONSE:", result)
    return result

# =======================================================
# Using IP Camera
# =======================================================

@router.post("/trigger-scan")
def trigger_anpr_scan(background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    """Capture a frame from IP Camera and run ANPR logic."""
    cap = cv2.VideoCapture(ANPR_CAMERA_RTSP)
    ret, frame = cap.read()
    cap.release()

    if not ret:
        raise HTTPException(status_code=500, detail="Could not access IP Camera stream")

    # Save temporary frame to disk
    temp_path = os.path.join(IMAGE_DIR, f"live_capture_{uuid.uuid4().hex}.jpg")
    cv2.imwrite(temp_path, frame)

    # Call your existing AI Service (Port 8001)
    try:
        ai_result = call_ai_service(temp_path)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"AI Service error: {e}")

    # Use your existing logic to handle the plate number
    plate = normalize_plate(ai_result.get("plate_number", ""))
    #if plate:
        # Proceed with your existing crud.create_entry logic here
        #return {"status": "Detected", "plate": plate}
    
    #return {"status": "No plate detected"}

    confidence = ai_result.get("confidence", 0)

    if confidence < CONFIDENCE_THRESHOLD:
        raise HTTPException(status_code=400, detail="Low confidence ANPR")

    if not is_valid_indian_plate(plate):
        raise HTTPException(status_code=400, detail="Invalid Indian plate")

    vehicle = db.query(models.Vehicle).filter(
        models.Vehicle.plate_number == plate
    ).first()

    if not vehicle:
        # DO NOT CREATE in models.Vehicle
        # Adding explicitly to vehicle entry for unregistered popup
        v_entry = models.VehicleEntry(plate_number=plate, status="UNREGISTERED", source="IP_CAMERA")
        db.add(v_entry)
        db.commit()
        
        # Sync to Supabase
        if supabase:
            try:
                supabase.table("vehicle_entries").insert({
                    "plate_number": plate,
                    "status": "UNREGISTERED",
                    "source": "IP_CAMERA",
                    "entry_time": datetime.utcnow().isoformat()
                }).execute()
            except Exception as e:
                print(f"Supabase sync failed: {e}")

    if vehicle:
        open_txn = db.query(models.Transaction).filter(
            models.Transaction.vehicle_id == vehicle.vehicle_id,
            models.Transaction.exit_time == None
        ).first()
    else:
        open_txn = db.query(models.Transaction).filter(
            models.Transaction.plate_number == plate,
            models.Transaction.exit_time == None
        ).first()

    if open_txn:
        return {
            "plate_number": plate,
            "status": "ALREADY_INSIDE",
            "transaction_id": open_txn.transaction_id
        }

    txn = models.Transaction(
        vehicle_id=vehicle.vehicle_id if vehicle else None,
        plate_number=plate,
        entry_time=datetime.utcnow(),
        status="IN",
        barrier_opened=True,
        entry_image=temp_path
    )

    db.add(txn)
    db.commit()
    db.refresh(txn)

    # 4. ONLY NOW: Trigger Physical Barrier
    print(f"✅ Entry Recorded for {plate}. Opening Barrier...")
    background_tasks.add_task(open_barrier_hardware)

    try:
        auto_entry_weight(txn.transaction_id)
    except Exception as e:
        print(f"[Entry] auto_entry_weight non-fatal: {e}")

    try:
        mat_res = requests.post("http://127.0.0.1:8002/detect-material-from-camera", timeout=60)
        if mat_res.status_code == 200:
            mat_data = mat_res.json()
            detected_material = mat_data.get("material", "Empty")
            print(f"📸 Entry Material Detected: {detected_material}")
            db.refresh(txn)
            txn.material_type = detected_material
            txn.entry_material_type = detected_material
            db.commit()
    except Exception as e:
        print(f"[Entry] Material camera call failed (non-fatal): {e}")

    return {
        "plate_number": plate,
        "confidence": confidence,
        "transaction_id": txn.transaction_id,
        "barrier_opened": True,
        "status": "ENTRY_RECORDED_AND_OPENED"
    }

# ==============================================================

# =====================================================
# ENTRY
# =====================================================

@router.post("/entry")
def anpr_entry(background_tasks: BackgroundTasks, image: UploadFile = File(...), db: Session = Depends(get_db)):
    image_path = save_image(image)
    ai = call_ai_service(image_path)

    plate = normalize_plate(ai.get("plate_number", ""))
    confidence = ai.get("confidence", 0)

    if confidence < CONFIDENCE_THRESHOLD:
        raise HTTPException(status_code=400, detail="Low confidence ANPR")

    if not is_valid_indian_plate(plate):
        raise HTTPException(status_code=400, detail="Invalid Indian plate")

    vehicle = db.query(models.Vehicle).filter(
        models.Vehicle.plate_number == plate
    ).first()

    if not vehicle:
        # DO NOT CREATE in models.Vehicle
        v_entry = models.VehicleEntry(plate_number=plate, status="UNREGISTERED", source="WEB_UPLOAD")
        db.add(v_entry)
        db.commit()
        
        # Sync to Supabase
        if supabase:
            try:
                supabase.table("vehicle_entries").insert({
                    "plate_number": plate,
                    "status": "UNREGISTERED",
                    "source": "WEB_UPLOAD",
                    "entry_time": datetime.utcnow().isoformat()
                }).execute()
            except Exception as e:
                print(f"Supabase sync failed: {e}")

    if vehicle:
        open_txn = db.query(models.Transaction).filter(
            models.Transaction.vehicle_id == vehicle.vehicle_id,
            models.Transaction.exit_time == None
        ).first()
    else:
        open_txn = db.query(models.Transaction).filter(
            models.Transaction.plate_number == plate,
            models.Transaction.exit_time == None
        ).first()

    if open_txn:
        return {
            "plate_number": plate,
            "status": "ALREADY_INSIDE",
            "transaction_id": open_txn.transaction_id
        }

    txn = models.Transaction(
        vehicle_id=vehicle.vehicle_id if vehicle else None,
        plate_number=plate,
        entry_time=datetime.utcnow(),
        status="IN",
        barrier_opened=True,
        entry_image=image_path
    )

    db.add(txn)
    db.commit()
    db.refresh(txn)

    # 4. ONLY NOW: Trigger Physical Barrier
    print(f"✅ Entry Recorded for {plate}. Opening Barrier...")
    background_tasks.add_task(open_barrier_hardware)

    try:
        auto_entry_weight(txn.transaction_id)
    except Exception as e:
        print(f"[Entry] auto_entry_weight non-fatal: {e}")

    try:
        mat_res = requests.post("http://127.0.0.1:8002/detect-material-from-camera", timeout=60)
        if mat_res.status_code == 200:
            mat_data = mat_res.json()
            detected_material = mat_data.get("material", "Empty")
            print(f"📸 Entry Material Detected: {detected_material}")
            db.refresh(txn)
            txn.material_type = detected_material
            txn.entry_material_type = detected_material
            db.commit()
    except Exception as e:
        print(f"[Entry] Material camera call failed (non-fatal): {e}")

    return {
        "plate_number": plate,
        "confidence": confidence,
        "transaction_id": txn.transaction_id,
        "barrier_opened": True
    }

# =====================================================
# EXIT  (🔥 FIXED HERE)
# =====================================================

@router.post("/exit")
def anpr_exit(background_tasks: BackgroundTasks, image: UploadFile = File(...), db: Session = Depends(get_db)):
    image_path = save_image(image)
    ai = call_ai_service(image_path)

    plate = normalize_plate(ai.get("plate_number", ""))
    confidence = ai.get("confidence", 0)

    if confidence < CONFIDENCE_THRESHOLD:
        raise HTTPException(status_code=400, detail="Low confidence ANPR")

    if not is_valid_indian_plate(plate):
        raise HTTPException(status_code=400, detail="Invalid Indian plate")

    vehicle = db.query(models.Vehicle).filter(
        models.Vehicle.plate_number == plate
    ).first()

    if vehicle:
        txn = db.query(models.Transaction).filter(
            (models.Transaction.vehicle_id == vehicle.vehicle_id) | (models.Transaction.plate_number == plate),
            models.Transaction.exit_time == None,
            models.Transaction.status == "IN"
        ).first()
    else:
        txn = db.query(models.Transaction).filter(
            models.Transaction.plate_number == plate,
            models.Transaction.exit_time == None,
            models.Transaction.status == "IN"
        ).first()

    if not txn:
        raise HTTPException(status_code=400, detail="No active transaction")

    # ✅ Save exit image and mark log
    txn.exit_image = image_path
    txn.barrier_opened = True
    db.commit()

    # 🔥 Trigger Physical Barrier to let truck OUT
    if txn:
        print(f"✅ Exit Registered for {plate}. Opening Barrier...")
        background_tasks.add_task(open_barrier_hardware)

    # 🔥 EXIT WEIGHT CLOSES TRANSACTION
    try:
        auto_exit_weight(txn.transaction_id)
    except Exception as e:
        print(f"[Exit] auto_exit_weight non-fatal: {e}")

    try:
        mat_res = requests.post("http://127.0.0.1:8002/detect-material-from-camera", timeout=60)
        if mat_res.status_code == 200:
            mat_data = mat_res.json()
            detected_material = mat_data.get("material", "Empty")
            print(f"📸 Exit Material Detected: {detected_material}")
            db.refresh(txn)
            txn.exit_material_type = detected_material
            db.commit()
    except Exception as e:
        print(f"[Exit] Material camera call failed (non-fatal): {e}")

    return {
        "plate_number": plate,
        "status": "EXIT_AUTHORIZED",
        "barrier_opened": True
    }

# =====================================================
# UNREGISTERED QUEUE
# =====================================================

@router.get("/unregistered/latest")
def get_latest_unregistered(db: Session = Depends(get_db)):
    """Used by dashboard to show the New Vehicle popup."""
    time_threshold = datetime.utcnow() - timedelta(minutes=10)
    
    # 1. Look for recent Unregistered Vehicle Entries
    entry = db.query(models.VehicleEntry).filter(
        models.VehicleEntry.status == "UNREGISTERED",
        models.VehicleEntry.entry_time >= time_threshold
    ).order_by(models.VehicleEntry.entry_time.desc()).first()

    if entry:
        # 2. Check if the vehicle itself is still unregistered
        vehicle = db.query(models.Vehicle).filter(models.Vehicle.plate_number == entry.plate_number).first()
        if not vehicle:
            return {"status": "UNREGISTERED", "plate_number": entry.plate_number}
            
    return {"status": "NONE"}

class SkipEntryRequest(BaseModel):
    plate_number: str

@router.post("/entry-skip")
def skip_unregistered_entry(req: SkipEntryRequest, db: Session = Depends(get_db)):
    """Called when user clicks 'Weight Only' on the new vehicle popup."""
    plate = normalize_plate(req.plate_number)
    
    # 1. Mark VehicleEntry as processed so popup goes away
    v_entry = db.query(models.VehicleEntry).filter(
        models.VehicleEntry.plate_number == plate,
        models.VehicleEntry.status == "UNREGISTERED"
    ).order_by(models.VehicleEntry.entry_time.desc()).first()
    
    if v_entry:
        v_entry.status = "PROCESSED"
        db.commit()
        
        # Update Supabase status
        if supabase:
            try:
                supabase.table("vehicle_entries").update({"status": "PROCESSED"})\
                    .eq("plate_number", plate).eq("status", "UNREGISTERED").execute()
            except Exception as e:
                print(f"Supabase update failed: {e}")
        
    # 2. Fetch the transaction that was created when it entered, to return to UI
    vehicle = db.query(models.Vehicle).filter(models.Vehicle.plate_number == plate).first()
    if vehicle:
        txn = db.query(models.Transaction).filter(
            models.Transaction.vehicle_id == vehicle.vehicle_id,
            models.Transaction.status == "IN"
        ).order_by(models.Transaction.transaction_id.desc()).first()
    else:
        txn = db.query(models.Transaction).filter(
            models.Transaction.plate_number == plate,
            models.Transaction.status == "IN"
        ).order_by(models.Transaction.transaction_id.desc()).first()
        
    if txn:
        row = {c.name: getattr(txn, c.name) for c in txn.__table__.columns}
        row["plate_number"] = plate
        row["transporter_name"] = vehicle.transporter_name if vehicle else None
        row["owner_name"] = vehicle.owner_name if vehicle else None
        return row
            
    return {"status": "OK", "message": "Popup skipped"}

"""
  # 8️⃣ Barrier log
    if hasattr(models, "BarrierLog"):
        barrier_log = models.BarrierLog(
            transaction_id=txn.transaction_id,
            action="OPEN"
        )
        db.add(barrier_log)
        db.commit()
"""
