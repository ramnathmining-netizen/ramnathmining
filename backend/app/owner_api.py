from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import Optional
from pydantic import BaseModel
from app.database import get_db
from app import models

router = APIRouter(prefix="/owners", tags=["Owners"])


# ── Schemas ───────────────────────────────────────────────────────────────────
class OwnerCreate(BaseModel):
    owner_name:       str
    transporter_name: str
    mobile_number:    Optional[str] = None
    username:         str
    password:         str


class OwnerUpdate(BaseModel):
    owner_name:       Optional[str] = None
    transporter_name: Optional[str] = None
    mobile_number:    Optional[str] = None
    password:         Optional[str] = None


# ── GET all owners with their login info ──────────────────────────────────────
@router.get("")
def get_owners(db: Session = Depends(get_db)):
    owners = db.query(models.Owner).order_by(models.Owner.created_at.desc()).all()
    result = []
    for o in owners:
        # Find linked user account
        user = db.query(models.User).filter(
            models.User.full_name == str(o.owner_id)
        ).first()
        result.append({
            "owner_id":        o.owner_id,
            "owner_name":      o.owner_name,
            "transporter_name": getattr(o, "transporter_name", "—"),
            "mobile_number":   o.mobile_number  or "—",
            "username":        user.username     if user else "—",
            "created_at":      o.created_at.strftime("%d/%m/%Y %H:%M") if o.created_at else "—",
        })
    return result


# ── POST create owner + login account ────────────────────────────────────────
@router.post("")
def create_owner(data: OwnerCreate, db: Session = Depends(get_db)):
    # Check username not taken
    existing_user = db.query(models.User).filter(
        models.User.username == data.username
    ).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="Username already exists")

    # Get client role
    client_role = db.query(models.Role).filter(
        models.Role.role_name == "client"
    ).first()
    if not client_role:
        client_role = models.Role(role_name="client")
        db.add(client_role)
        db.commit()
        db.refresh(client_role)

    # Create owner record
    owner = models.Owner(
        owner_name     = data.owner_name,
        mobile_number  = data.mobile_number,
        payment_cycle  = "DAILY",
        running_balance= 0,
    )
    # Add transporter_name if column exists
    if hasattr(models.Owner, "transporter_name"):
        owner.transporter_name = data.transporter_name
    db.add(owner)
    db.commit()
    db.refresh(owner)

    # Create login — store owner_id in full_name as link, transporter_name for filtering
    user = models.User(
        username         = data.username,
        password_hash    = data.password,
        role_id          = client_role.id,
        full_name        = str(owner.owner_id),
        transporter_name = data.transporter_name,
    )
    db.add(user)
    db.commit()

    return {"status": "created", "owner_id": owner.owner_id, "username": data.username}


# ── DELETE owner + their login ────────────────────────────────────────────────
@router.delete("/{owner_id}")
def delete_owner(owner_id: int, db: Session = Depends(get_db)):
    owner = db.query(models.Owner).filter(models.Owner.owner_id == owner_id).first()
    if not owner:
        raise HTTPException(status_code=404, detail="Owner not found")

    # Delete linked user account
    db.query(models.User).filter(
        models.User.full_name == str(owner_id)
    ).delete()

    db.delete(owner)
    db.commit()
    return {"status": "deleted"}


# ── PATCH reset password ──────────────────────────────────────────────────────
@router.patch("/{owner_id}/password")
def reset_password(owner_id: int, data: OwnerUpdate, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(
        models.User.full_name == str(owner_id)
    ).first()
    if not user:
        raise HTTPException(status_code=404, detail="No login found for this owner")
    if data.password:
        user.password_hash = data.password
    db.commit()
    return {"status": "password updated"}
