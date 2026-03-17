from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app import crud, schemas, models

router = APIRouter(prefix="/weight", tags=["Weight"])

@router.post("/exit", response_model=schemas.ExitWeightResponse)
def exit_weight(
    request: schemas.ExitWeightRequest,
    db: Session = Depends(get_db)
):
    transaction = crud.update_exit_weight(
        db=db,
        transaction_id=request.transaction_id,
        exit_weight=request.exit_weight
    )

    if not transaction:
        raise HTTPException(status_code=400, detail="Invalid exit weight request")

    # ── Auto-fetch royalty rate by tyre count ──────────────────────────────
    royalty_rate   = None
    royalty_amount = None
    truck_type     = "REGISTERED"
    is_registered  = True
    number_of_tyres = None

    vehicle = db.query(models.Vehicle).filter(
        models.Vehicle.vehicle_id == transaction.vehicle_id
    ).first()

    if vehicle:
        is_registered   = getattr(vehicle, "is_registered", True)
        number_of_tyres = vehicle.number_of_tyres
        truck_type      = "REGISTERED" if is_registered else "OUTSIDE"

        if vehicle.number_of_tyres:
            rr = db.query(models.RoyaltyRate).filter(
                models.RoyaltyRate.tyre_count == vehicle.number_of_tyres
            ).first()
            if rr:
                royalty_rate   = float(rr.rate_per_kg)
                net_kg         = abs(transaction.net_weight) if transaction.net_weight else 0
                royalty_amount = round(net_kg * royalty_rate, 2)

        # Save to transaction
        transaction.truck_type  = truck_type
        if royalty_rate   is not None: transaction.royalty_rate   = royalty_rate
        if royalty_amount is not None: transaction.royalty_amount = royalty_amount
        db.commit()
        db.refresh(transaction)

    return {
        "transaction_id":  transaction.transaction_id,
        "entry_weight":    transaction.entry_weight,
        "exit_weight":     transaction.exit_weight,
        "net_weight":      transaction.net_weight,
        "total_amount":    transaction.total_amount,
        "royalty_rate":    royalty_rate,
        "royalty_amount":  royalty_amount,
        "truck_type":      truck_type,
        "is_registered":   is_registered,
        "number_of_tyres": number_of_tyres,
        "status":          transaction.status,
    }
    
	