import enum
from datetime import datetime, date
from uuid import UUID
from sqlalchemy import event
from app.models import Vehicle, Transaction, Material, VehicleEntry, Owner, RoyaltyRate
from app.supabase_client import supabase

def serialize_for_supabase(target):
    data = {}
    for c in target.__table__.columns:
        val = getattr(target, c.name)
        if isinstance(val, (datetime, date)):
            val = val.isoformat()
        elif isinstance(val, UUID):
            val = str(val)
        elif isinstance(val, enum.Enum):
            val = val.value
        data[c.name] = val
    return data

def sync_to_supabase(target):
    if not supabase:
        return
    try:
        table_name = target.__tablename__
        data = serialize_for_supabase(target)
        
        # Primary key lookup to determine upsert
        primary_keys = [key.name for key in target.__mapper__.primary_key]
        
        # Upsert requires a match on unique key, usually primary key
        # In supabase-js python client, upsert takes data and optionally `on_conflict`
        # We will just do a standard upsert.
        if primary_keys:
            supabase.table(table_name).upsert(data).execute()
            print(f"🔄 Sync {table_name}: Successful")
    except Exception as e:
        print(f"❌ Supabase Sync Error for {target.__tablename__}: {e}")

# Register listeners for all major tables
for model in [Vehicle, Transaction, Material, VehicleEntry, Owner, RoyaltyRate]:
    @event.listens_for(model, 'after_insert')
    @event.listens_for(model, 'after_update')
    def receive_after_change(mapper, connection, target):
        sync_to_supabase(target)
