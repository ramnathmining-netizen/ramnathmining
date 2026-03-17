from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from datetime import datetime, timedelta
from .database import get_db
from .models import VehicleEntry
from .schemas import EntryResponse
import uuid

router = APIRouter(prefix="/vehicle_entry", tags=["Vehicle Entry"])

DUPLICATE_WINDOW_SECONDS = 15


# ── CREATE (called by ESP32 push) ────────────────────────────────────────────
@router.post("/create", response_model=EntryResponse)
def create_entry(
    plate_number: str,
    image_path:   str,
    source:       str = "ANPR",
    db: Session = Depends(get_db)
):
    # Deduplicate within 15-second window
    recent = (
        db.query(VehicleEntry)
        .filter(VehicleEntry.plate_number == plate_number)
        .order_by(VehicleEntry.entry_time.desc())
        .first()
    )
    if recent:
        diff = datetime.utcnow() - recent.entry_time
        if diff.total_seconds() < DUPLICATE_WINDOW_SECONDS:
            return recent  # Return existing, don't create duplicate

    entry = VehicleEntry(
        id=uuid.uuid4(),
        plate_number=plate_number.upper().replace(" ", "").replace("-", ""),
        image_path=image_path,
        source=source,
        status="DETECTED",
        entry_time=datetime.utcnow(),
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


# ── GET LATEST (polled by ANPR.tsx every 2.5s) ───────────────────────────────
@router.get("/latest", response_model=EntryResponse)
def get_latest_entry(db: Session = Depends(get_db)):
    entry = (
        db.query(VehicleEntry)
        .order_by(VehicleEntry.entry_time.desc())
        .first()
    )
    if not entry:
        raise HTTPException(status_code=404, detail="No detections yet")
    return entry


# ── GET LIST (history log in ANPR.tsx) ───────────────────────────────────────
@router.get("/", response_model=list[EntryResponse])
def get_entries(limit: int = 8, db: Session = Depends(get_db)):
    return (
        db.query(VehicleEntry)
        .order_by(VehicleEntry.entry_time.desc())
        .limit(limit)
        .all()
    )


# ── MARK AS PROCESSED (after transaction is confirmed) ───────────────────────
@router.patch("/{entry_id}/processed")
def mark_processed(entry_id: str, db: Session = Depends(get_db)):
    entry = db.query(VehicleEntry).filter(VehicleEntry.id == entry_id).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Entry not found")
    entry.status = "processed"
    db.commit()
    return {"status": "updated"}
