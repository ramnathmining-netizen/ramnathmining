from fastapi import APIRouter, UploadFile, File, Depends, HTTPException
from sqlalchemy.orm import Session
from datetime import datetime
import os, uuid, shutil, requests, re

from app.database import get_db
from app import models
from app.services.weighbridge_service import auto_entry_weight, auto_exit_weight

router = APIRouter(prefix="/anpr", tags=["ANPR"])

_last_unregistered: dict = {}

AI_SERVICE_URL = "http://127.0.0.1:8001/detect-plate"
IMAGE_DIR = "anpr_images"

CONFIDENCE_THRESHOLD = 0.55
INDIAN_PLATE_REGEX = r"^[A-Z]{2}\d{2}[A-Z]{1,2}\d{4}$"

os.makedirs(IMAGE_DIR, exist_ok=True)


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
        response = requests.post(AI_SERVICE_URL, files={"file": f}, timeout=60)
    if response.status_code != 200:
        raise HTTPException(status_code=400, detail="AI service failed")
    result = response.json()
    print("🔍 AI RAW RESPONSE:", result)
    return result


# =====================================================
# ENTRY — exactly your original, unchanged
# =====================================================

@router.post("/entry")
def anpr_entry(image: UploadFile = File(...), db: Session = Depends(get_db)):
    image_path = save_image(image)
    ai = call_ai_service(image_path)

    plate      = normalize_plate(ai.get("plate_number", ""))
    confidence = ai.get("confidence", 0)

    if confidence < CONFIDENCE_THRESHOLD:
        raise HTTPException(status_code=400, detail="Low confidence ANPR")
    if not is_valid_indian_plate(plate):
        raise HTTPException(status_code=400, detail="Invalid Indian plate")

    vehicle = db.query(models.Vehicle).filter(
        models.Vehicle.plate_number == plate
    ).first()
    if not vehicle:
        _last_unregistered["plate"] = plate
        _last_unregistered["seen"]  = True
        return {
            "plate_number":   plate,
            "confidence":     confidence,
            "status":         "UNREGISTERED",
            "transaction_id": None,
            "barrier_opened": False,
        }

    open_txn = db.query(models.Transaction).filter(
        models.Transaction.vehicle_id == vehicle.vehicle_id,
        models.Transaction.exit_time  == None
    ).first()
    if open_txn:
        return {"plate_number": plate, "status": "ALREADY_INSIDE",
                "transaction_id": open_txn.transaction_id}

    txn = models.Transaction(
        vehicle_id     = vehicle.vehicle_id,
        entry_time     = datetime.utcnow(),
        status         = "IN",
        barrier_opened = True,
        entry_image    = image_path,
        royalty_number = 0,
        royalty_weight = 0.0
    )
    db.add(txn)
    db.commit()
    db.refresh(txn)

    auto_entry_weight(txn.transaction_id)

    # Fire-and-forget to material camera — your original
    try:
        requests.post("http://127.0.0.1:8002/detect-material-from-camera", timeout=60)
    except Exception as e:
        print(f"[Entry] Material camera call failed (non-fatal): {e}")

    return {
        "plate_number":   plate,
        "confidence":     confidence,
        "transaction_id": txn.transaction_id,
        "barrier_opened": True
    }



# ── Dashboard polls this every 3s ─────────────────────────────────────────────
@router.get("/unregistered/latest")
def get_unregistered():
    if _last_unregistered.get("seen"):
        _last_unregistered["seen"] = False
        return {"status": "UNREGISTERED", "plate_number": _last_unregistered.get("plate")}
    return {"status": "NONE"}

# ── Skip: insert vehicle(NA, is_registered=False) + transaction ───────────────
from pydantic import BaseModel as _BaseModel
class SkipRequest(_BaseModel):
    plate_number: str

@router.post("/entry-skip")
def entry_skip(data: SkipRequest, db: Session = Depends(get_db)):
    plate = normalize_plate(data.plate_number)

    vehicle = db.query(models.Vehicle).filter(
        models.Vehicle.plate_number == plate
    ).first()
    if not vehicle:
        vehicle = models.Vehicle(
            plate_number     = plate,
            transporter_name = "NA",
            owner_name       = "NA",
            owner_mobile     = "NA",
            is_registered    = False,
        )
        db.add(vehicle)
        db.commit()
        db.refresh(vehicle)

    open_txn = db.query(models.Transaction).filter(
        models.Transaction.vehicle_id == vehicle.vehicle_id,
        models.Transaction.exit_time  == None
    ).first()
    if open_txn:
        return {
            "transaction_id":  open_txn.transaction_id,
            "plate_number":    vehicle.plate_number,
            "transporter_name": vehicle.transporter_name,
            "owner_name":      vehicle.owner_name,
            "status":          "ALREADY_INSIDE",
            "is_registered":   False,
            "truck_type":      "NOT REGISTERED",
        }

    txn = models.Transaction(
        vehicle_id          = vehicle.vehicle_id,
        entry_time          = datetime.utcnow(),
        status              = "IN",
        barrier_opened      = True,
        material_type       = "NA",
        entry_material_type = "NA",
        truck_type          = "NOT REGISTERED",
        payment_status      = "PENDING",
    )
    db.add(txn)
    db.commit()
    db.refresh(txn)

    auto_entry_weight(txn.transaction_id)

    try:
        requests.post("http://127.0.0.1:8002/detect-material-from-camera", timeout=60)
    except Exception as e:
        print(f"[Skip] Material camera non-fatal: {e}")

    return {
        "transaction_id":   txn.transaction_id,
        "plate_number":     vehicle.plate_number,
        "transporter_name": vehicle.transporter_name,
        "owner_name":       vehicle.owner_name,
        "entry_time":       txn.entry_time.strftime("%Y-%m-%dT%H:%M:%S"),
        "status":           txn.status,
        "is_registered":    False,
        "truck_type":       "NOT REGISTERED",
    }

# =====================================================
# EXIT — your original + one extra call to /material/exit
# =====================================================

@router.post("/exit")
def anpr_exit(image: UploadFile = File(...), db: Session = Depends(get_db)):
    image_path = save_image(image)
    ai = call_ai_service(image_path)

    plate      = normalize_plate(ai.get("plate_number", ""))
    confidence = ai.get("confidence", 0)

    if confidence < CONFIDENCE_THRESHOLD:
        raise HTTPException(status_code=400, detail="Low confidence ANPR")
    if not is_valid_indian_plate(plate):
        raise HTTPException(status_code=400, detail="Invalid Indian plate")

    vehicle = db.query(models.Vehicle).filter(
        models.Vehicle.plate_number == plate
    ).first()
    if not vehicle:
        raise HTTPException(status_code=404, detail="Vehicle not found")

    txn = db.query(models.Transaction).filter(
        models.Transaction.vehicle_id == vehicle.vehicle_id,
        models.Transaction.exit_time  == None,
        models.Transaction.status     == "IN"
    ).first()
    if not txn:
        raise HTTPException(status_code=400, detail="No active transaction")

    # ✅ DO NOT CLOSE TRANSACTION HERE — your original comment kept
    txn.exit_image     = image_path
    txn.barrier_opened = True
    db.commit()

    # 🔥 EXIT WEIGHT CLOSES TRANSACTION — your original
    auto_exit_weight(txn.transaction_id)

    # ✅ NOW detect exit material and recalculate billing with confirmed material
    try:
        with open(image_path, "rb") as img_f:
            requests.post(
                f"http://127.0.0.1:8000/material/exit?transaction_id={txn.transaction_id}",
                files={"file": ("exit.jpg", img_f, "image/jpeg")},
                timeout=30
            )
    except Exception as e:
        print(f"[Exit] material/exit call failed (non-fatal): {e}")

    return {
        "plate_number":   plate,
        "confidence":     confidence,
        "transaction_id": txn.transaction_id,
        "barrier_opened": True
    }
