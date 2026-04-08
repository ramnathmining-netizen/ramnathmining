"""
manual_api.py — Manual override endpoints
  POST   /manual/transaction          — create manual transaction (camera bypass)
  PATCH  /manual/transaction/{id}/plate   — override plate on existing txn
  PATCH  /manual/transaction/{id}/material — override material on existing txn
  GET    /materials                   — list all materials
  POST   /materials                   — add new material
  PUT    /materials/{id}              — update rate
  DELETE /materials/{id}              — delete material
  GET    /vehicles                    — list all registered vehicles
  POST   /vehicles                    — register new vehicle (full details)
  DELETE /vehicles/{id}               — remove vehicle
"""

from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional

from app.database import get_db
from app import models

router = APIRouter(tags=["Manual Override"])


# ─── Pydantic schemas ────────────────────────────────────────────────────────

class MaterialCreate(BaseModel):
    material_name: str
    rate_per_kg: float

class MaterialUpdate(BaseModel):
    material_name: Optional[str] = None
    rate_per_kg: Optional[float] = None

class MaterialOut(BaseModel):
    material_id: int
    material_name: str
    rate_per_kg: float

    class Config:
        from_attributes = True


class VehicleCreate(BaseModel):
    plate_number: str
    transporter_name: Optional[str] = None
    owner_name: Optional[str] = None
    owner_mobile: Optional[str] = None
    number_of_tyres: Optional[int] = None

class VehicleOut(BaseModel):
    vehicle_id: int
    plate_number: str
    transporter_name: Optional[str] = None
    owner_name: Optional[str] = None
    owner_mobile: Optional[str] = None
    number_of_tyres: Optional[int] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class ManualTransactionCreate(BaseModel):
    plate_number: str
    material_name: Optional[str] = None

class PlatePatch(BaseModel):
    plate_number: str

class MaterialPatch(BaseModel):
    material_name: str


# ─── MATERIALS ────────────────────────────────────────────────────────────────

@router.get("/materials", response_model=list[MaterialOut])
def list_materials(db: Session = Depends(get_db)):
    return db.query(models.Material).order_by(models.Material.material_name).all()


@router.post("/materials", response_model=MaterialOut)
def add_material(data: MaterialCreate, db: Session = Depends(get_db)):
    existing = db.query(models.Material).filter(
        models.Material.material_name == data.material_name.strip()
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="Material already exists")
    mat = models.Material(
        material_name=data.material_name.strip(),
        rate_per_kg=data.rate_per_kg
    )
    db.add(mat)
    db.commit()
    db.refresh(mat)
    return mat


@router.put("/materials/{material_id}", response_model=MaterialOut)
def update_material(material_id: int, data: MaterialUpdate, db: Session = Depends(get_db)):
    mat = db.query(models.Material).filter(models.Material.material_id == material_id).first()
    if not mat:
        raise HTTPException(status_code=404, detail="Material not found")
    if data.material_name is not None:
        mat.material_name = data.material_name.strip()
    if data.rate_per_kg is not None:
        mat.rate_per_kg = data.rate_per_kg
    db.commit()
    db.refresh(mat)
    return mat


@router.delete("/materials/{material_id}")
def delete_material(material_id: int, db: Session = Depends(get_db)):
    mat = db.query(models.Material).filter(models.Material.material_id == material_id).first()
    if not mat:
        raise HTTPException(status_code=404, detail="Material not found")
    db.delete(mat)
    db.commit()
    return {"deleted": material_id}


# ─── VEHICLES ─────────────────────────────────────────────────────────────────

@router.get("/vehicles", response_model=list[VehicleOut])
def list_vehicles(db: Session = Depends(get_db)):
    return db.query(models.Vehicle).order_by(models.Vehicle.created_at.desc()).all()


@router.post("/vehicles", response_model=VehicleOut)
def register_vehicle(data: VehicleCreate, db: Session = Depends(get_db)):
    plate = data.plate_number.strip().upper()
    existing = db.query(models.Vehicle).filter(models.Vehicle.plate_number == plate).first()
    if existing:
        raise HTTPException(status_code=400, detail="Vehicle already registered")
    v = models.Vehicle(
        plate_number=plate,
        transporter_name=data.transporter_name,
        owner_name=data.owner_name,
        owner_mobile=data.owner_mobile,
        number_of_tyres=data.number_of_tyres,
    )
    db.add(v)
    db.commit()
    db.refresh(v)
    return v


@router.delete("/vehicles/{vehicle_id}")
def delete_vehicle(vehicle_id: int, db: Session = Depends(get_db)):
    v = db.query(models.Vehicle).filter(models.Vehicle.vehicle_id == vehicle_id).first()
    if not v:
        raise HTTPException(status_code=404, detail="Vehicle not found")
    db.delete(v)
    db.commit()
    return {"deleted": vehicle_id}


# ─── MANUAL TRANSACTION ENTRY ─────────────────────────────────────────────────

@router.post("/manual/transaction")
def create_manual_transaction(data: ManualTransactionCreate, db: Session = Depends(get_db)):
    """
    Create a manual transaction bypassing ANPR camera.
    Auto-creates vehicle record if plate not found.
    Optionally sets material at creation time.
    """
    plate = data.plate_number.strip().upper()

    # get or create vehicle
    vehicle = db.query(models.Vehicle).filter(models.Vehicle.plate_number == plate).first()
    if not vehicle:
        vehicle = models.Vehicle(plate_number=plate)
        db.add(vehicle)
        db.commit()
        db.refresh(vehicle)

    # resolve material
    material_id = None
    material_type = None
    if data.material_name:
        mat = db.query(models.Material).filter(
            models.Material.material_name == data.material_name.strip()
        ).first()
        if mat:
            material_id = mat.material_id
            material_type = mat.material_name
        else:
            material_type = data.material_name.strip()

    txn = models.Transaction(
        vehicle_id=vehicle.vehicle_id,
        material_id=material_id,
        material_type=material_type,
        entry_material_type=material_type,
        entry_time=datetime.utcnow(),
        status="IN",
    )
    db.add(txn)
    db.commit()
    db.refresh(txn)

    return {
        "transaction_id": txn.transaction_id,
        "plate_number": plate,
        "material_type": material_type,
        "status": txn.status,
        "entry_time": txn.entry_time,
        "message": "Manual transaction created successfully",
    }


@router.patch("/manual/transaction/{transaction_id}/plate")
def override_plate(transaction_id: int, data: PlatePatch, db: Session = Depends(get_db)):
    """Override / correct the plate number on an existing transaction."""
    txn = db.query(models.Transaction).filter(models.Transaction.transaction_id == transaction_id).first()
    if not txn:
        raise HTTPException(status_code=404, detail="Transaction not found")

    plate = data.plate_number.strip().upper()
    vehicle = db.query(models.Vehicle).filter(models.Vehicle.plate_number == plate).first()
    if not vehicle:
        vehicle = models.Vehicle(plate_number=plate)
        db.add(vehicle)
        db.commit()
        db.refresh(vehicle)

    txn.vehicle_id = vehicle.vehicle_id
    db.commit()
    return {"transaction_id": transaction_id, "new_plate": plate}


@router.patch("/manual/transaction/{transaction_id}/material")
def override_material(transaction_id: int, data: MaterialPatch, db: Session = Depends(get_db)):
    """Override / correct the material type on an existing transaction."""
    txn = db.query(models.Transaction).filter(models.Transaction.transaction_id == transaction_id).first()
    if not txn:
        raise HTTPException(status_code=404, detail="Transaction not found")

    mat = db.query(models.Material).filter(
        models.Material.material_name == data.material_name.strip()
    ).first()

    txn.material_type = data.material_name.strip()
    txn.material_id = mat.material_id if mat else None
    db.commit()
    return {"transaction_id": transaction_id, "new_material": data.material_name.strip()}
