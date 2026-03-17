from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app import crud

router = APIRouter(
    prefix="/weighbridge",
    tags=["Weighbridge"]
)

@router.post("/entry")
def record_entry_weight(
    transaction_id: int,
    weight: float,
    db: Session = Depends(get_db)
):
    txn = crud.update_entry_weight(
        db=db,
        transaction_id=transaction_id,
        weight=weight
    )

    if not txn:
        raise HTTPException(
            status_code=404,
            detail="Transaction not found or not in IN state"
        )

    return {
        "transaction_id": txn.transaction_id,
        "entry_weight": txn.entry_weight,
        "entry_time": txn.entry_time,
        "status": "ENTRY_WEIGHT_RECORDED"
    }
