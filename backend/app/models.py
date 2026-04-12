import datetime  # Standard module import
import uuid
from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Boolean
from sqlalchemy.orm import relationship
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.sql import func
from .database import Base

class TimestampSyncMixin:
    last_modified_at = Column(DateTime, default=func.now(), onupdate=func.now())
    sync_status      = Column(String, default="PENDING")

class Vehicle(Base, TimestampSyncMixin):
    __tablename__ = "vehicles"
    vehicle_id       = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    plate_number     = Column(String,      unique=True, nullable=False)
    transporter_name = Column(String(150), nullable=True)
    owner_name       = Column(String(150), nullable=True)
    owner_mobile     = Column(String(20),  nullable=True)
    number_of_tyres  = Column(Integer,     nullable=True)
    is_registered    = Column(Boolean,     default=True)
    created_at       = Column(DateTime, default=datetime.datetime.now)

class Transaction(Base, TimestampSyncMixin):
    __tablename__ = "transactions"
    transaction_id      = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    vehicle_id          = Column(UUID(as_uuid=True), ForeignKey("vehicles.vehicle_id"), nullable=True)
    plate_number        = Column(String, nullable=True)
    material_id         = Column(UUID(as_uuid=True), ForeignKey("materials.material_id"), nullable=True)
    entry_time          = Column(DateTime, default=datetime.datetime.now)
    exit_time           = Column(DateTime, nullable=True)
    entry_weight        = Column(Float,   nullable=True)
    exit_weight         = Column(Float,   nullable=True)
    net_weight          = Column(Float,   nullable=True)
    material_type       = Column(String,  nullable=True)
    entry_material_type = Column(String,  nullable=True)
    exit_material_type  = Column(String,  nullable=True)
    exit_material_id    = Column(UUID(as_uuid=True), ForeignKey("materials.material_id"), nullable=True)
    entry_image         = Column(String,  nullable=True)
    exit_image          = Column(String,  nullable=True)
    status              = Column(String,  default="IN")
    barrier_opened      = Column(Boolean, default=False)
    rate_per_kg         = Column(Float,   nullable=True)
    total_amount        = Column(Float,   nullable=True)
    total_amount_final  = Column(Float,   nullable=True)
    payment_mode        = Column(String,  nullable=True)
    payment_status      = Column(String,  nullable=True)
    royalty_number      = Column(String,  nullable=True)
    royalty_weight      = Column(Float,   nullable=True)
    lease_name          = Column(String,  nullable=True)
    destination_place   = Column(String,  nullable=True)
    rst_number          = Column(String,  nullable=True)
    royalty_rate        = Column(Float,   nullable=True)
    royalty_amount      = Column(Float,   nullable=True)
    driver_amount       = Column(Float,   nullable=True)
    weighing_charge     = Column(Float,   nullable=True)
    truck_type          = Column(String,  nullable=True)

class VehicleEntry(Base, TimestampSyncMixin):
    __tablename__ = "vehicle_entry"
    id           = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    plate_number = Column(String)
    entry_time   = Column(DateTime, default=datetime.datetime.now)
    image_path   = Column(String)
    source       = Column(String)
    status       = Column(String)

class Owner(Base, TimestampSyncMixin):
    __tablename__ = "owners"
    owner_id         = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    owner_name       = Column(String(150), nullable=False)
    transporter_name = Column(String(150), nullable=True)
    mobile_number    = Column(String(20))
    payment_cycle    = Column(String(20), default="DAILY")
    running_balance  = Column(Float, default=0)
    created_at       = Column(DateTime, default=datetime.datetime.now)

class BarrierLog(Base, TimestampSyncMixin):
    __tablename__ = "barrier_logs"
    log_id            = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    transaction_id    = Column(UUID(as_uuid=True), ForeignKey("transactions.transaction_id"), nullable=True)
    action            = Column(String(20))
    action_time       = Column(DateTime, server_default=func.now())
    entry_material_id = Column(UUID(as_uuid=True), ForeignKey("materials.material_id"), nullable=True)
    exit_material_id  = Column(UUID(as_uuid=True), ForeignKey("materials.material_id"), nullable=True)
    rate_per_kg       = Column(Float,   nullable=True)
    total_amount      = Column(Float,   nullable=True)
    payment_mode      = Column(String(20), nullable=True)
    payment_status    = Column(String(20), default="PENDING")
    lease_name        = Column(String(150), nullable=True)
    destination_place = Column(String(150), nullable=True)

class Material(Base, TimestampSyncMixin):
    __tablename__ = "materials"
    material_id   = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    material_name = Column(String(50), unique=True, nullable=False)
    rate_per_kg   = Column(Float, default=0.0)

class RoyaltyRate(Base, TimestampSyncMixin):
    __tablename__ = "royalty_rates"
    id          = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    material_id = Column(UUID(as_uuid=True), ForeignKey("materials.material_id"), nullable=True)
    tyre_count  = Column(Integer, nullable=False)
    rate_per_kg = Column(Float,   nullable=False, default=0.0)
    description = Column(String(100), nullable=True)
    created_at  = Column(DateTime, default=datetime.datetime.now)

class Role(Base, TimestampSyncMixin):
    __tablename__ = "roles"
    id        = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    role_name = Column(String, unique=True, nullable=False)
    users     = relationship("User", back_populates="role")

class User(Base, TimestampSyncMixin):
    __tablename__ = "users"
    id               = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    username         = Column(String, unique=True, index=True, nullable=False)
    password_hash    = Column(String, nullable=False)
    role_id          = Column(UUID(as_uuid=True), ForeignKey("roles.id"))
    full_name        = Column(String,      nullable=True)
    transporter_name = Column(String(150), nullable=True)
    mobile_number    = Column(String(20),  nullable=True)
    created_at       = Column(DateTime, default=func.now())
    role             = relationship("Role", back_populates="users")
