from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional
from app.database import get_db
from app import models

router = APIRouter(prefix="/vehicles", tags=["Vehicles"])

class VehicleFullCreate(BaseModel):
    plate_number:     str
    transporter_name: Optional[str] = None
    owner_name:       Optional[str] = None
    owner_mobile:     Optional[str] = None
    number_of_tyres:  Optional[int] = None

@router.get("")
def list_vehicles(db: Session = Depends(get_db)):
    return db.query(models.Vehicle).order_by(models.Vehicle.vehicle_id.desc()).all()

@router.get("/lookup/{plate}")
def lookup_vehicle(plate: str, db: Session = Depends(get_db)):
    clean = plate.strip().replace(" ", "").replace("-", "").upper()
    vehicle = db.query(models.Vehicle).filter(models.Vehicle.plate_number == clean).first()
    if not vehicle:
        raise HTTPException(status_code=404, detail=f"Vehicle {clean} not found")
    return vehicle

@router.post("")
def register_vehicle_full(data: VehicleFullCreate, db: Session = Depends(get_db)):
    plate = data.plate_number.strip().replace(" ", "").replace("-", "").upper()
    existing = db.query(models.Vehicle).filter(models.Vehicle.plate_number == plate).first()
    if existing:
        raise HTTPException(status_code=400, detail=f"Vehicle {plate} already registered")
    vehicle = models.Vehicle(
        plate_number     = plate,
        transporter_name = data.transporter_name,
        owner_name       = data.owner_name,
        owner_mobile     = data.owner_mobile,
        number_of_tyres  = data.number_of_tyres or 0,
    )
    db.add(vehicle)
    db.commit()
    db.refresh(vehicle)
    return vehicle

@router.delete("/{vehicle_id}")
def delete_vehicle(vehicle_id: int, db: Session = Depends(get_db)):
    vehicle = db.query(models.Vehicle).filter(models.Vehicle.vehicle_id == vehicle_id).first()
    if not vehicle:
        raise HTTPException(status_code=404, detail="Vehicle not found")
    db.delete(vehicle)
    db.commit()
    return {"status": "deleted", "vehicle_id": vehicle_id}
