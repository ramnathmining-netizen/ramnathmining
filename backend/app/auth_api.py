from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from .database import get_db  # ✅ Use relative import (the dot means "this folder")
from . import models, schemas  # ✅ Use relative import

router = APIRouter(prefix="/auth", tags=["Authentication"])

@router.post("/login", response_model=schemas.UserResponse)
def login(request: schemas.LoginRequest, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.username == request.username).first()
    
    if not user or user.password_hash != request.password:
        raise HTTPException(status_code=401, detail="INVALID CREDENTIALS")
    
    return {
        "username":         user.username,
        "role":             user.role.role_name,
        "transporter_name": user.transporter_name or ""
    }