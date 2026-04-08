
#######################  Vehicle table etries ##########################
from pydantic import BaseModel
from typing import Optional

class VehicleCreate(BaseModel):
    plate_number:     str
    transporter_name: Optional[str] = None
    owner_name:       Optional[str] = None
    owner_mobile:     Optional[str] = None
    number_of_tyres:  Optional[int] = None
    is_registered:    bool          = True

class VehicleResponse(BaseModel):
    vehicle_id:       int
    plate_number:     str
    transporter_name: Optional[str] = None
    owner_name:       Optional[str] = None
    owner_mobile:     Optional[str] = None
    number_of_tyres:  Optional[int] = None
    is_registered:    bool          = True

    class Config:
        orm_mode = True

#######################  Transaction table etries ##########################

from datetime import datetime

class TransactionEntry(BaseModel):
    plate_number: str

class TransactionExit(BaseModel):
    plate_number: str

class TransactionResponse(BaseModel):
    transaction_id: int
    vehicle_id: int
    entry_time: datetime | None
    exit_time: datetime | None
    status: str

    class Config:
        orm_mode = True


################################# Vehicle Entry Schema ##############################

from pydantic import BaseModel
from datetime import datetime
from uuid import UUID

class EntryResponse(BaseModel):
    id: UUID
    plate_number: str
    entry_time: datetime
    image_path: str
    status: str

    class Config:
        from_attributes = True

################################ Exit Wight API Schema ###################################

from pydantic import BaseModel
from typing import Optional

class ExitWeightRequest(BaseModel):
    transaction_id: int
    exit_weight: float
    lease_name: Optional[str] = None
    destination_place: Optional[str] = None
    payment_mode: Optional[str] = None


class ExitWeightResponse(BaseModel):
    transaction_id:  int
    entry_weight:    float
    exit_weight:     float
    net_weight:      float
    total_amount:    Optional[float]
    royalty_rate:    Optional[float] = None
    royalty_amount:  Optional[float] = None
    truck_type:      Optional[str]   = None
    is_registered:   Optional[bool]  = None
    number_of_tyres: Optional[int]   = None
    status:          str

######################login###########################################
class LoginRequest(BaseModel):
    username: str
    password: str

class UserResponse(BaseModel):
    username:         str
    role:             str
    transporter_name: str = ""

    class Config:
        from_attributes = True

# Check F:\minin_ai_system\backend\app\schemas.py

class TransactionResponse(BaseModel):
    transaction_id:      int
    plate_number:        Optional[str]   = None
    transporter_name:    Optional[str]   = None
    owner_name:          Optional[str]   = None
    owner_mobile:        Optional[str]   = None
    entry_weight:        Optional[float] = None
    exit_weight:         Optional[float] = None
    net_weight:          Optional[float] = None
    status:              str
    material_type:       Optional[str]   = None
    entry_material_type: Optional[str]   = None
    exit_material_type:  Optional[str]   = None
    exit_material_id:    Optional[int]   = None
    rate_per_kg:         Optional[float] = None
    total_amount:        Optional[float] = None
    total_amount_final:  Optional[float] = None
    payment_mode:        Optional[str]   = None
    payment_status:      Optional[str]   = None
    entry_time:          Optional[str]   = None
    exit_time:           Optional[str]   = None
    royalty_number:      Optional[str]   = None
    royalty_weight:      Optional[float] = None
    lease_name:          Optional[str]   = None
    destination_place:   Optional[str]   = None
    rst_number:          Optional[str]   = None
    royalty_rate:        Optional[float] = None
    royalty_amount:      Optional[float] = None
    driver_amount:       Optional[float] = None
    weighing_charge:     Optional[float] = None
    truck_type:          Optional[str]   = None
    is_registered:       Optional[bool]  = None
    number_of_tyres:     Optional[int]   = None

    class Config:
        from_attributes = True