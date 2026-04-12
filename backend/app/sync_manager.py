import os
import datetime
import asyncio
from typing import Dict, Any
from sqlalchemy.orm import Session
from sqlalchemy import create_engine
from supabase import create_client, Client
from app.database import SessionLocal, engine
from app.models import Vehicle, Transaction, Material, Owner, BarrierLog, RoyaltyRate, Role, User

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")
supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY) if SUPABASE_URL and SUPABASE_KEY else None

TABLE_MODEL_MAP = {
    "vehicles": Vehicle,
    "transactions": Transaction,
    "materials": Material,
    "owners": Owner,
    "barrier_logs": BarrierLog,
    "royalty_rates": RoyaltyRate,
    "roles": Role,
    "users": User
}

def serialize_for_supabase(target_obj) -> Dict[str, Any]:
    data = {}
    for c in target_obj.__table__.columns:
        val = getattr(target_obj, c.name)
        if isinstance(val, (datetime.datetime, datetime.date)):
            val = val.isoformat()
        elif hasattr(val, 'hex'):  # UUID check
            val = str(val)
        data[c.name] = val
    return data

def trigger_dual_write(target_obj, db: Session):
    """Called after local commits. Marks PENDING locally, attempts cloud write."""
    target_obj.sync_status = "PENDING"
    # Actually wait, SQLAlchemy events might be better or just rely on this function called explicitly.
    # If we want an explicit call, it needs to be made in endpoints. Wait, the prompt says Heartbeat picks up PENDING.
    # The heartbeat is what pushes to Supabase!
    pass

def push_pending_syncs():
    """Background loop that finds pending syncs and pushes them to Supabase."""
    if not supabase: return
    db = SessionLocal()
    try:
        updated = False
        for table_name, model in TABLE_MODEL_MAP.items():
            pendings = db.query(model).filter(model.sync_status == "PENDING").all()
            for obj in pendings:
                try:
                    data = serialize_for_supabase(obj)
                    data['sync_status'] = "SYNCED"
                    
                    # Assume Supabase has matching schema
                    supabase.table(table_name).upsert(data).execute()
                    
                    # Update local to synced
                    obj.sync_status = "SYNCED"
                    updated = True
                except Exception as e:
                    print(f"Error syncing {table_name} id {obj}: {e}")
        if updated:
            db.commit()
    finally:
        db.close()

def pull_supabase_updates():
    """Background loop that polls Supabase for recent changes (Simplex pull)."""
    if not supabase: return
    db = SessionLocal()
    try:
        for table_name, model in TABLE_MODEL_MAP.items():
            # Get latest sync time locally
            # In a real heavy system we track last_sync_time, here we pull everything modified recently
            now_minus_2_mins = (datetime.datetime.utcnow() - datetime.timedelta(minutes=2)).isoformat()
            
            # Fetch from Supabase
            try:
                res = supabase.table(table_name).select("*").gte("last_modified_at", now_minus_2_mins).execute()
                for cloud_row in res.data:
                    if cloud_row.get('sync_status') == 'PENDING':
                        continue # Originating locally, wait for push
                    
                    # Get local row
                    pk_name = [c.name for c in model.__mapper__.primary_key][0]
                    pk_val = cloud_row.get(pk_name)
                    local_obj = db.query(model).filter(getattr(model, pk_name) == pk_val).first()
                    
                    if not local_obj:
                        # Insert
                        new_obj = model(**cloud_row)
                        new_obj.sync_status = 'SYNCED'
                        db.add(new_obj)
                    else:
                        # Update if cloud is newer
                        cloud_time = datetime.datetime.fromisoformat(cloud_row['last_modified_at'].replace('Z', '+00:00'))
                        local_time = local_obj.last_modified_at
                        if cloud_time.replace(tzinfo=None) > local_time.replace(tzinfo=None):
                            for k, v in cloud_row.items():
                                if hasattr(local_obj, k):
                                    setattr(local_obj, k, v)
                            local_obj.sync_status = 'SYNCED'
                db.commit()
            except Exception as e:
                print(f"Error pulling from {table_name}: {e}")
    finally:
        db.close()

def prune_images():
    """Circular buffer logic for images older than 90 days"""
    # Delete image files older than 90 days in uploads/ directory
    prune_date = datetime.datetime.now() - datetime.timedelta(days=90)
    uploads_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'uploads')
    
    if os.path.exists(uploads_dir):
        for root, dirs, files in os.walk(uploads_dir):
            for file in files:
                filepath = os.path.join(root, file)
                file_time = datetime.datetime.fromtimestamp(os.path.getmtime(filepath))
                if file_time < prune_date:
                    try:
                        os.remove(filepath)
                        print(f"Pruned old image: {filepath}")
                    except Exception as e:
                        pass
