import time
from app.weighbridge import read_weight
from app.database import SessionLocal
from app import models


# =====================================================
# ENTRY WEIGHT
# =====================================================

def auto_entry_weight(transaction_id: int):
    print("⚖️ Reading weighbridge ENTRY weight...")
    weight = read_weight()
    print(f"📤 Saving ENTRY weight {weight} KG for TXN {transaction_id}")

    db = SessionLocal()
    try:
        txn = db.query(models.Transaction).filter(
            models.Transaction.transaction_id == transaction_id,
            models.Transaction.status == "IN"
        ).first()
        if txn:
            txn.entry_weight = weight
            db.commit()
            print("✅ ENTRY weight recorded successfully")
        else:
            print("❌ Transaction not found for entry weight")
    except Exception as e:
        print(f"❌ ENTRY weight error: {e}")
        db.rollback()
    finally:
        db.close()


# =====================================================
# EXIT WEIGHT + BILLING
# =====================================================

def auto_exit_weight(transaction_id: int):
    print("⚖️ Reading weighbridge EXIT weight...")
    time.sleep(2)  # wait for truck to settle on scale
    weight = read_weight()
    print(f"📤 Saving EXIT weight {weight} KG for TXN {transaction_id}")

    db = SessionLocal()
    try:
        txn = db.query(models.Transaction).filter(
            models.Transaction.transaction_id == transaction_id,
            models.Transaction.status == "IN"
        ).first()

        if not txn:
            print("❌ Transaction not found for exit weight")
            return

        if txn.entry_weight is None:
            print("❌ Entry weight missing — cannot calculate net weight")
            return

        # Save weights
        txn.exit_weight = weight
        txn.net_weight  = abs(weight - txn.entry_weight)   # always positive
        txn.exit_time   = __import__('datetime').datetime.utcnow()
        txn.status      = "COMPLETED"
        txn.barrier_opened = False

        # Billing — try material_id FK first, then material_type name
        material = None
        if txn.material_id:
            material = db.query(models.Material).filter(
                models.Material.material_id == txn.material_id
            ).first()
        if material is None and txn.material_type:
            material = db.query(models.Material).filter(
                models.Material.material_name == txn.material_type
            ).first()
            if material:
                txn.material_id = material.material_id  # backfill FK

        if material and material.rate_per_kg and float(material.rate_per_kg) > 0:
            txn.rate_per_kg  = material.rate_per_kg
            txn.total_amount = round(txn.net_weight * float(material.rate_per_kg), 2)
            print(f"💰 Billing: {txn.net_weight} kg × Rs{material.rate_per_kg} = Rs{txn.total_amount}")
        else:
            print(f"⚠️ Billing skipped — material={txn.material_type}, no rate found")

        db.commit()
        print(f"✅ EXIT weight recorded & transaction closed. Amount=Rs{txn.total_amount}")

    except Exception as e:
        print(f"❌ EXIT weight error: {e}")
        db.rollback()
    finally:
        db.close()
