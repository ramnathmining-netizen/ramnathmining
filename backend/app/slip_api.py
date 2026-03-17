from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional
import requests, os
from app.database import get_db
from app import models

router = APIRouter(tags=["Slip"])

TWILIO_SID   = os.getenv("TWILIO_ACCOUNT_SID",  "YOUR_SID")
TWILIO_TOKEN = os.getenv("TWILIO_AUTH_TOKEN",    "YOUR_TOKEN")
TWILIO_FROM  = os.getenv("TWILIO_WHATSAPP_FROM", "whatsapp:+14155238886")

class SlipDetailsUpdate(BaseModel):
    royalty_number:    Optional[str]   = None
    royalty_weight:    Optional[float] = None
    destination_place: Optional[str]   = None
    payment_mode:      Optional[str]   = None
    payment_status:    Optional[str]   = None

def _send_whatsapp_slip(txn, vehicle) -> bool:
    mobile = vehicle.owner_mobile if vehicle else None
    if not mobile:
        print(f"[WA] Skipped txn #{txn.transaction_id} no mobile")
        return False
    plate   = vehicle.plate_number  if vehicle else "Unknown"
    owner   = vehicle.owner_name    if vehicle else "Owner"
    mat     = txn.material_type     or "Unknown"
    net_kg  = f"{txn.net_weight:.1f}"      if txn.net_weight   else "--"
    net_ton = f"{txn.net_weight/1000:.3f}" if txn.net_weight   else "--"
    amount  = f"{txn.total_amount:,.2f}"   if txn.total_amount else "--"
    rate    = str(txn.rate_per_kg)         if txn.rate_per_kg  else "--"
    rst     = str(txn.transaction_id).zfill(4)
    dt      = txn.exit_time.strftime("%d/%m/%Y %H:%M") if txn.exit_time else "--"
    pay_m   = txn.payment_mode      or "--"
    pay_s   = txn.payment_status    or "PENDING"
    royalty = txn.royalty_number    or "--"
    dest    = txn.destination_place or "--"
    lease   = txn.lease_name        or "RAMNATH"
    msg = (
        "*Ramnath Mining - Weighment Slip*\n"
        "===========================\n"
        f"RST No.    : #{rst}\n"
        f"Date       : {dt}\n"
        f"Lease      : {lease}\n"
        "===========================\n"
        f"Vehicle    : {plate}\n"
        f"Owner      : {owner}\n"
        f"Material   : {mat}\n"
        f"Royalty No.: {royalty}\n"
        f"Destination: {dest}\n"
        "===========================\n"
        f"Net Weight : {net_kg} kg ({net_ton} t)\n"
        f"Rate       : Rs.{rate}/kg\n"
        f"*Amount    : Rs.{amount}*\n"
        f"Payment    : {pay_m} - {pay_s}\n"
        "===========================\n"
        "Thank you! - Ramnath Mining"
    )
    try:
        clean = mobile.strip().lstrip("+").lstrip("91").lstrip("0")
        to = f"whatsapp:+91{clean}"
        url = f"https://api.twilio.com/2010-04-01/Accounts/{TWILIO_SID}/Messages.json"
        resp = requests.post(url, data={"From": TWILIO_FROM, "To": to, "Body": msg},
                             auth=(TWILIO_SID, TWILIO_TOKEN), timeout=15)
        result = resp.json()
        if "error_code" in result:
            print(f"[WA] Error: {result.get('message')}")
            return False
        print(f"[WA] Sent to {to} SID={result.get('sid')}")
        return True
    except Exception as e:
        print(f"[WA] Exception: {e}")
        return False

@router.patch("/transactions/{transaction_id}/slip-details")
def update_slip_details(transaction_id: int, payload: SlipDetailsUpdate, db: Session = Depends(get_db)):
    txn = db.query(models.Transaction).filter(models.Transaction.transaction_id == transaction_id).first()
    if not txn:
        raise HTTPException(status_code=404, detail=f"Transaction {transaction_id} not found")
    if payload.royalty_number    is not None: txn.royalty_number    = payload.royalty_number
    if payload.royalty_weight    is not None: txn.royalty_weight    = payload.royalty_weight
    if payload.destination_place is not None: txn.destination_place = payload.destination_place
    if payload.payment_mode      is not None: txn.payment_mode      = payload.payment_mode
    if payload.payment_status    is not None: txn.payment_status    = payload.payment_status
    if not txn.lease_name:
        txn.lease_name = "RAMNATH"
    db.commit()
    db.refresh(txn)
    vehicle = db.query(models.Vehicle).filter(models.Vehicle.vehicle_id == txn.vehicle_id).first()
    wa_sent = _send_whatsapp_slip(txn, vehicle)
    return {
        "success": True,
        "transaction_id":    txn.transaction_id,
        "royalty_number":    txn.royalty_number,
        "royalty_weight":    float(txn.royalty_weight) if txn.royalty_weight else None,
        "destination_place": txn.destination_place,
        "payment_mode":      txn.payment_mode,
        "payment_status":    txn.payment_status,
        "lease_name":        txn.lease_name,
        "total_amount":      float(txn.total_amount) if txn.total_amount else None,
        "whatsapp_sent":     wa_sent,
    }
