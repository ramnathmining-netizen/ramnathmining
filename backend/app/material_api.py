from fastapi import APIRouter, UploadFile, File, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
import requests
from uuid import UUID

from app.database import get_db
from app import models
from app.utils import save_image

router = APIRouter(
    prefix="/material",
    tags=["Material"]
)

MATERIAL_AI_URL = "http://127.0.0.1:8002/detect-material"
CONFIDENCE_THRESHOLD = 0.50


@router.post("/entry")
def material_entry(
    transaction_id: UUID,
    file: UploadFile = File(...),
    db: Session = Depends(get_db)
):
    # Validate transaction
    transaction = (
        db.query(models.Transaction)
        .filter(models.Transaction.transaction_id == transaction_id)
        .first()
    )

    if not transaction:
        raise HTTPException(status_code=404, detail="Transaction not found")

    # Prevent duplicate
    if transaction.material_type is not None:
        raise HTTPException(
            status_code=400,
            detail="Material already recorded"
        )

    # Save image
    image_path = save_image(file, prefix="material")

    # Call AI
    try:
        with open(image_path, "rb") as img:
            response = requests.post(
                MATERIAL_AI_URL,
                files={"file": img},
                timeout=30
            )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    if response.status_code != 200:
        raise HTTPException(
            status_code=500,
            detail=f"Material AI failed: {response.text}"
        )

    ai_result = response.json()

    material_name = ai_result.get("material")
    confidence = ai_result.get("confidence", 0)

    # Allow empty
    if not material_name or confidence < CONFIDENCE_THRESHOLD:
        material_name = "Empty"
        confidence = 1.0

    # Save to transaction
    material_record = db.query(models.Material).filter(
        models.Material.material_name == material_name
    ).first()

    if material_record:
        transaction.material_id = material_record.material_id

    transaction.material_type = material_name
    transaction.entry_material_type = material_name
    db.commit()
    db.refresh(transaction)

    return {
        "transaction_id": transaction.transaction_id,
        "material": material_name,
        "confidence": confidence,
        "status": "MATERIAL_RECORDED"
    }


@router.post("/exit")
def material_exit(
    transaction_id: UUID,
    file: UploadFile = File(...),
    db: Session = Depends(get_db)
):
    # Validate transaction
    transaction = (
        db.query(models.Transaction)
        .filter(models.Transaction.transaction_id == transaction_id)
        .first()
    )
    if not transaction:
        raise HTTPException(status_code=404, detail="Transaction not found")

    # Save image
    image_path = save_image(file, prefix="material_exit")

    # Call AI
    try:
        with open(image_path, "rb") as img:
            response = requests.post(
                MATERIAL_AI_URL,
                files={"file": img},
                timeout=30
            )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    if response.status_code != 200:
        raise HTTPException(
            status_code=500,
            detail=f"Material AI failed: {response.text}"
        )

    ai_result = response.json()
    material_name = ai_result.get("material")
    confidence    = ai_result.get("confidence", 0)

    if not material_name or confidence < CONFIDENCE_THRESHOLD:
        material_name = "Empty"
        confidence    = 1.0

    # Save exit material type
    transaction.exit_material_type = material_name
    
    material_record = db.query(models.Material).filter(
        models.Material.material_name == material_name
    ).first()
    
    if material_record:
        transaction.exit_material_id = material_record.material_id

    # If entry material was Empty or not set, backfill it too
    if not transaction.material_type or transaction.material_type == "Empty":
        transaction.material_type = material_name
        if material_record:
            transaction.material_id = material_record.material_id

    db.commit()
    db.refresh(transaction)

    return {
        "transaction_id":    transaction.transaction_id,
        "exit_material":     material_name,
        "confidence":        confidence,
        "status":            "EXIT_MATERIAL_RECORDED"
    }


# ── Royalty Rates (material_id + tyre_count) ──────────────────────────────────

class RoyaltyRateUpsert(BaseModel):
    material_id:  UUID
    tyre_count:   int
    royalty_rate: float

class RoyaltyRateOut(BaseModel):
    id: UUID
    material_id: UUID | None = None
    tyre_count: int
    rate_per_kg: float
    class Config:
        from_attributes = True

@router.get("/royalty-rates", response_model=list[RoyaltyRateOut])
def get_royalty_rates(db: Session = Depends(get_db)):
    return db.query(models.RoyaltyRate).order_by(
        models.RoyaltyRate.material_id,
        models.RoyaltyRate.tyre_count
    ).all()

@router.post("/royalty-rates", response_model=RoyaltyRateOut)
def upsert_royalty_rate(data: RoyaltyRateUpsert, db: Session = Depends(get_db)):
    existing = db.query(models.RoyaltyRate).filter(
        models.RoyaltyRate.material_id == data.material_id,
        models.RoyaltyRate.tyre_count  == data.tyre_count,
    ).first()
    if existing:
        existing.rate_per_kg = data.royalty_rate
        db.commit(); db.refresh(existing)
        return existing
    r = models.RoyaltyRate(
        material_id = data.material_id,
        tyre_count  = data.tyre_count,
        rate_per_kg = data.royalty_rate,
    )
    db.add(r); db.commit(); db.refresh(r)
    return r

@router.delete("/royalty-rates/{rate_id}")
def delete_royalty_rate(rate_id: UUID, db: Session = Depends(get_db)):
    r = db.query(models.RoyaltyRate).filter(models.RoyaltyRate.id == rate_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Rate not found")
    db.delete(r); db.commit()
    return {"status": "deleted"}


# ─── MATERIALS CRUD ──────────────────────────────────────────────────────────

class MaterialCreate(BaseModel):
    material_name: str
    rate_per_kg: float

class MaterialUpdate(BaseModel):
    material_name: str | None = None
    rate_per_kg: float | None = None

class MaterialOut(BaseModel):
    material_id: UUID
    material_name: str
    rate_per_kg: float
    class Config:
        from_attributes = True

@router.get("", response_model=list[MaterialOut])
def list_materials(db: Session = Depends(get_db)):
    # Auto-sync materials discovered by AI in transactions
    txn_materials = db.query(models.Transaction.material_type).filter(
        models.Transaction.material_type.isnot(None),
        models.Transaction.material_type != "Empty"
    ).distinct().all()
    
    for (m_type,) in txn_materials:
        if m_type:
            existing = db.query(models.Material).filter(
                models.Material.material_name == m_type
            ).first()
            if not existing:
                new_mat = models.Material(material_name=m_type, rate_per_kg=0.0)
                db.add(new_mat)
    
    db.commit()
    return db.query(models.Material).order_by(models.Material.material_name).all()

@router.post("", response_model=MaterialOut)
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

@router.put("/{material_id}", response_model=MaterialOut)
def update_material(material_id: UUID, data: MaterialUpdate, db: Session = Depends(get_db)):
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

@router.delete("/{material_id}")
def delete_material(material_id: UUID, db: Session = Depends(get_db)):
    mat = db.query(models.Material).filter(models.Material.material_id == material_id).first()
    if not mat:
        raise HTTPException(status_code=404, detail="Material not found")
    db.delete(mat)
    db.commit()
    return {"deleted": material_id}
