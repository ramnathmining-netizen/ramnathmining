import os
import sys
sys.path.append(os.path.join(os.path.dirname(__file__), 'backend'))
from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from app.models import Base, Material, Role, User, RoyaltyRate, Vehicle, Owner, Transaction, BarrierLog, VehicleEntry
from supabase import create_client, Client
import datetime

load_dotenv(os.path.join(os.path.dirname(__file__), 'backend', '.env'))

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://postgres:user@localhost:5432/mining_db")
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql://", 1)

engine = create_engine(DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

SUPABASE_URL = os.getenv("SUPABASE_URL", "https://iaqoaugunnvweicupncr.supabase.co")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")
supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

def to_dict(obj):
    if not obj: return None
    data = {}
    for c in obj.__table__.columns:
        val = getattr(obj, c.name)
        if isinstance(val, datetime.datetime):
            val = val.isoformat()
        elif isinstance(val, uuid.UUID):
            val = str(val)
        data[c.name] = val
    return data

def migrate_table(db, Model, table_name):
    print(f"Migrating {table_name}...")
    records = db.query(Model).all()
    if not records:
        print(f"No records found in {table_name}.")
        return

    # Delete existing data in supabase to avoid conflict? Or use upsert?
    # Supabase python sdk allows upsert.
    data_list = [to_dict(r) for r in records]
    
    # Batch the upsert
    batch_size = 100
    for i in range(0, len(data_list), batch_size):
        batch = data_list[i:i+batch_size]
        try:
            # We use upsert so if it already exists it just updates
            response = supabase.table(table_name).upsert(batch).execute()
            print(f"  Pushed {len(batch)} records to {table_name}.")
        except Exception as e:
            print(f"  Error pushing to {table_name}: {e}")

if __name__ == "__main__":
    db = SessionLocal()
    try:
        import uuid # Ensure uuid is imported for serialization
        # Order matters for foreign keys!
        tables_to_migrate = [
            (Material, 'materials'),
            (Role, 'roles'),
            (User, 'users'),
            (RoyaltyRate, 'royalty_rates'),
            (Vehicle, 'vehicles'),
            (Owner, 'owners'),
            (Transaction, 'transactions'),
            (BarrierLog, 'barrier_logs'),
            (VehicleEntry, 'vehicle_entry')
        ]
        for Model, table_name in tables_to_migrate:
            migrate_table(db, Model, table_name)
        print("Migration complete!")
    finally:
        db.close()
