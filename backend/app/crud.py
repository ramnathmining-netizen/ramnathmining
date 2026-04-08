from datetime import datetime
from sqlalchemy.orm import Session
from app import models
from fastapi import HTTPException


def get_vehicle_by_plate(db: Session, plate_number: str):
    return db.query(models.Vehicle).filter(
        models.Vehicle.plate_number == plate_number
    ).first()


def get_or_create_vehicle(db: Session, plate_number: str):
    vehicle = get_vehicle_by_plate(db, plate_number)
    if vehicle:
        return vehicle
    vehicle = models.Vehicle(plate_number=plate_number)
    db.add(vehicle)
    db.commit()
    db.refresh(vehicle)
    return vehicle


def get_transaction(db: Session, transaction_id: int):
    return db.query(models.Transaction).filter(
        models.Transaction.transaction_id == transaction_id
    ).first()


def create_vehicle(db: Session, plate_number: str):
    return get_or_create_vehicle(db, plate_number)


def create_entry(db: Session, plate_number: str):
    vehicle = get_vehicle_by_plate(db, plate_number)
    if not vehicle:
        return None
    txn = models.Transaction(
        vehicle_id=vehicle.vehicle_id,
        entry_time=datetime.utcnow(),
        status="IN",
    )
    db.add(txn)
    db.commit()
    db.refresh(txn)
    return txn


def create_exit(db: Session, plate_number: str):
    vehicle = get_vehicle_by_plate(db, plate_number)
    if not vehicle:
        return None
    txn = db.query(models.Transaction).filter(
        models.Transaction.vehicle_id == vehicle.vehicle_id,
        models.Transaction.status == "IN"
    ).order_by(models.Transaction.transaction_id.desc()).first()
    if not txn:
        return None
    txn.exit_time = datetime.utcnow()
    txn.status    = "COMPLETED"
    db.commit()
    db.refresh(txn)
    return txn


# =========================
# ENTRY WEIGHT — unchanged
# =========================
def update_entry_weight(db: Session, transaction_id: int, weight: float):
    transaction = db.query(models.Transaction).filter(
        models.Transaction.transaction_id == transaction_id,
        models.Transaction.status == "IN"
    ).first()

    if not transaction:
        return None

    transaction.entry_weight = weight
    transaction.entry_time   = datetime.utcnow()
    db.commit()
    db.refresh(transaction)
    return transaction


# =========================
# EXIT WEIGHT — fixed abs() and added material_type name fallback
# =========================
def update_exit_weight(db: Session, transaction_id: int, exit_weight: float):
    transaction = db.query(models.Transaction).filter(
        models.Transaction.transaction_id == transaction_id,
        models.Transaction.status == "IN"
    ).first()

    if not transaction:
        raise HTTPException(status_code=400, detail="Invalid or closed transaction")

    if transaction.entry_weight is None:
        raise HTTPException(status_code=400, detail="Entry weight not found")

    transaction.exit_weight  = exit_weight
    transaction.net_weight   = abs(exit_weight - transaction.entry_weight)  # ← fixed abs()
    transaction.exit_time    = datetime.utcnow()
    transaction.status       = "COMPLETED"
    transaction.barrier_opened = False

    # ── Billing ───────────────────────────────────────────────────────────────
    material = None

    # Try material_id FK first (set by /material/entry)
    if transaction.material_id:
        material = db.query(models.Material).filter(
            models.Material.material_id == transaction.material_id
        ).first()

    # Fallback: look up by material_type name if material_id was null
    if material is None and transaction.material_type and transaction.material_type != "Empty":
        material = db.query(models.Material).filter(
            models.Material.material_name == transaction.material_type
        ).first()
        if material:
            transaction.material_id = material.material_id  # backfill FK
            print(f"[Billing] Resolved via name '{transaction.material_type}' → id={material.material_id}")

    if material and float(material.rate_per_kg) > 0:
        transaction.rate_per_kg  = material.rate_per_kg
        transaction.total_amount = round(transaction.net_weight * float(material.rate_per_kg), 2)
        print(f"[Billing] ✅ {transaction.net_weight} kg × Rs{material.rate_per_kg} = Rs{transaction.total_amount}")

        # Owner balance update — your original logic unchanged
        vehicle = db.query(models.Vehicle).filter(
            models.Vehicle.vehicle_id == transaction.vehicle_id
        ).first()
        if vehicle and vehicle.owner_id:
            owner = db.query(models.Owner).filter(
                models.Owner.owner_id == vehicle.owner_id
            ).first()
            if owner and owner.payment_cycle != "DAILY":
                owner.running_balance += transaction.total_amount
    else:
        print(f"[Billing] ⚠️ Skipped — material='{transaction.material_type}' no rate found")

    db.commit()
    db.refresh(transaction)
    return transaction


# =========================
# GET ALL TRANSACTIONS
# Joins vehicles table so the API response includes
# plate_number, transporter_name, owner_name, owner_mobile
# without any schema change to the Transaction ORM model.
# =========================
def get_all_transactions(db: Session, skip: int = 0, limit: int = 100):
    rows = (
        db.query(models.Transaction, models.Vehicle)
        .outerjoin(models.Vehicle, models.Transaction.vehicle_id == models.Vehicle.vehicle_id)
        .order_by(models.Transaction.transaction_id.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )

    result = []
    for txn, vehicle in rows:
        # Build a plain dict from the transaction ORM row
        row = {c.name: getattr(txn, c.name) for c in txn.__table__.columns}

        # Merge vehicle fields — these are the ones the dashboard needs
        if vehicle:
            row["plate_number"]     = vehicle.plate_number
            row["transporter_name"] = vehicle.transporter_name
            row["owner_name"]       = vehicle.owner_name
            row["owner_mobile"]     = vehicle.owner_mobile
        else:
            row["plate_number"]     = txn.plate_number
            row.setdefault("transporter_name", None)
            row.setdefault("owner_name",       None)
            row.setdefault("owner_mobile",     None)

        result.append(row)

    return result
