from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import cast, Date
from datetime import date
from typing import Optional
from app.database import get_db
from app import models

router = APIRouter(prefix="/reports", tags=["Reports"])


def apply_date_filter(query, from_date, to_date):
    if from_date:
        query = query.filter(cast(models.Transaction.exit_time, Date) >= from_date)
    if to_date:
        query = query.filter(cast(models.Transaction.exit_time, Date) <= to_date)
    return query


def txn_row(txn, vehicle, db):
    material_rate = "—"
    if txn.material_id:
        mat = db.query(models.Material).filter(models.Material.material_id == txn.material_id).first()
        if mat:
            material_rate = float(mat.rate_per_kg)
    elif txn.rate_per_kg:
        material_rate = float(txn.rate_per_kg)

    return {
        "date":           txn.exit_time.strftime("%d/%m/%Y %H:%M") if txn.exit_time else "—",
        "vehicle_number": vehicle.plate_number      if vehicle else getattr(txn, "plate_number", "—") or "—",
        "transporter":    vehicle.transporter_name  if vehicle else "—",
        "owner_name":     vehicle.owner_name        if vehicle else "—",
        "mobile":         vehicle.owner_mobile      if vehicle else "—",
        "royalty_number": str(txn.royalty_number)   if txn.royalty_number else "—",
        "royalty_weight": float(txn.royalty_weight) if txn.royalty_weight else 0,
        "net_weight_kg":  round(abs(txn.net_weight), 2) if txn.net_weight else 0,
        "material":       txn.material_type         or "—",
        "material_rate":  material_rate,
        "total_amount":   float(txn.total_amount)   if txn.total_amount else 0,
        "lease":          txn.lease_name            or "—",
        "site":           txn.destination_place     or "—",
        "payment_status": txn.payment_status        or "PENDING",
        "payment_mode":   txn.payment_mode          or "—",
        "transaction_id": txn.transaction_id,
    }


def get_vehicle_ids_for_transporter(db, transporter_name):
    """Return list of vehicle_ids belonging to a transporter. Strict filter."""
    vehicles = db.query(models.Vehicle).filter(
        models.Vehicle.transporter_name == transporter_name
    ).all()
    return [v.vehicle_id for v in vehicles], {v.vehicle_id: v for v in vehicles}


# ── 1. Daily transactions ─────────────────────────────────────────────────────
@router.get("/daily")
def daily_report(
    from_date:        date          = Query(default=date.today()),
    to_date:          date          = Query(default=date.today()),
    transporter_name: Optional[str] = Query(default=None),
    db: Session = Depends(get_db)
):
    q = db.query(models.Transaction).filter(models.Transaction.status == "COMPLETED")
    q = apply_date_filter(q, from_date, to_date)

    # STRICT: if transporter_name given, only return that transporter's vehicles
    vehicle_map = None
    if transporter_name:
        vehicle_ids, vehicle_map = get_vehicle_ids_for_transporter(db, transporter_name)
        if not vehicle_ids:
            return {"summary": {"total_trips": 0, "total_weight_kg": 0, "total_revenue": 0}, "rows": []}
        q = q.filter(models.Transaction.vehicle_id.in_(vehicle_ids))

    txns = q.order_by(models.Transaction.exit_time.desc()).all()

    rows = []
    for txn in txns:
        if vehicle_map:
            vehicle = vehicle_map.get(txn.vehicle_id)
        else:
            vehicle = db.query(models.Vehicle).filter(models.Vehicle.vehicle_id == txn.vehicle_id).first()
        rows.append(txn_row(txn, vehicle, db))

    return {
        "summary": {
            "total_trips":     len(rows),
            "total_weight_kg": round(sum(r["net_weight_kg"] for r in rows), 2),
            "total_revenue":   round(sum(r["total_amount"]  for r in rows), 2),
        },
        "rows": rows
    }


# ── 2. All transporter names (for dropdown) ───────────────────────────────────
@router.get("/transporters")
def get_transporters(db: Session = Depends(get_db)):
    vehicles = db.query(models.Vehicle).filter(
        models.Vehicle.transporter_name != None,
        models.Vehicle.transporter_name != ""
    ).all()
    names = sorted(set(v.transporter_name for v in vehicles if v.transporter_name))
    return {"transporters": names}


# ── 3. Transporter wise ───────────────────────────────────────────────────────
@router.get("/transporter")
def transporter_report(
    transporter_name: str  = Query(...),
    from_date:        date = Query(default=date.today()),
    to_date:          date = Query(default=date.today()),
    db: Session = Depends(get_db)
):
    vehicle_ids, vehicle_map = get_vehicle_ids_for_transporter(db, transporter_name)

    if not vehicle_ids:
        return {"summary": {"transporter": transporter_name, "total_trips": 0, "total_weight_kg": 0, "total_revenue": 0, "total_pending": 0}, "rows": []}

    q = db.query(models.Transaction).filter(
        models.Transaction.status == "COMPLETED",
        models.Transaction.vehicle_id.in_(vehicle_ids)
    )
    q = apply_date_filter(q, from_date, to_date)
    txns = q.order_by(models.Transaction.exit_time.desc()).all()

    rows = [txn_row(txn, vehicle_map.get(txn.vehicle_id), db) for txn in txns]
    total_pending = sum(r["total_amount"] for r in rows if r["payment_status"] == "PENDING")

    return {
        "summary": {
            "transporter":     transporter_name,
            "total_trips":     len(rows),
            "total_weight_kg": round(sum(r["net_weight_kg"] for r in rows), 2),
            "total_revenue":   round(sum(r["total_amount"]  for r in rows), 2),
            "total_pending":   round(total_pending, 2),
        },
        "rows": rows
    }


# ── 4. Pending payments ───────────────────────────────────────────────────────
@router.get("/pending")
def pending_report(
    from_date:        Optional[date] = Query(default=None),
    to_date:          Optional[date] = Query(default=None),
    transporter_name: Optional[str]  = Query(default=None),
    db: Session = Depends(get_db)
):
    q = db.query(models.Transaction).filter(
        models.Transaction.status         == "COMPLETED",
        models.Transaction.payment_status == "PENDING",
    )
    if from_date and to_date:
        q = apply_date_filter(q, from_date, to_date)

    # STRICT: if transporter_name given, only return that transporter's vehicles
    vehicle_map = None
    if transporter_name:
        vehicle_ids, vehicle_map = get_vehicle_ids_for_transporter(db, transporter_name)
        if not vehicle_ids:
            return {"summary": {"total_pending": 0, "total_pending_amount": 0}, "rows": []}
        q = q.filter(models.Transaction.vehicle_id.in_(vehicle_ids))

    txns = q.order_by(models.Transaction.exit_time.desc()).all()

    rows = []
    for txn in txns:
        if vehicle_map:
            vehicle = vehicle_map.get(txn.vehicle_id)
        else:
            vehicle = db.query(models.Vehicle).filter(models.Vehicle.vehicle_id == txn.vehicle_id).first()
        rows.append(txn_row(txn, vehicle, db))

    return {
        "summary": {
            "total_pending":        len(rows),
            "total_pending_amount": round(sum(r["total_amount"] for r in rows), 2),
        },
        "rows": rows
    }


# ── 5. Original full report (kept for backward compatibility) ─────────────────
@router.get("/transactions")
def full_report(db: Session = Depends(get_db)):
    results = db.query(models.Transaction).all()
    report = []
    for txn in results:
        report.append({
            "transaction_id":  txn.transaction_id,
            "vehicle_id":      txn.vehicle_id,
            "net_weight":      txn.net_weight,
            "rate_per_kg":     txn.rate_per_kg,
            "total_amount":    txn.total_amount,
            "payment_status":  txn.payment_status,
            "lease_name":      txn.lease_name,
            "destination_place": txn.destination_place
        })
    return report
