-- Mining Auto-System Hybrid Architecture Supabase Schema
-- Run this script inside the Supabase SQL Editor exactly as is

-- 1. Create Core Tables without Foreign Keys

CREATE TABLE vehicles (
    vehicle_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plate_number VARCHAR NOT NULL UNIQUE,
    transporter_name VARCHAR(150),
    owner_name VARCHAR(150),
    owner_mobile VARCHAR(20),
    number_of_tyres INTEGER,
    is_registered BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    last_modified_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    sync_status VARCHAR DEFAULT 'SYNCED'
);

CREATE TABLE materials (
    material_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    material_name VARCHAR(50) NOT NULL UNIQUE,
    rate_per_kg DOUBLE PRECISION DEFAULT 0.0,
    last_modified_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    sync_status VARCHAR DEFAULT 'SYNCED'
);

CREATE TABLE owners (
    owner_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_name VARCHAR(150) NOT NULL,
    transporter_name VARCHAR(150),
    mobile_number VARCHAR(20),
    payment_cycle VARCHAR(20) DEFAULT 'DAILY',
    running_balance DOUBLE PRECISION DEFAULT 0,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    last_modified_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    sync_status VARCHAR DEFAULT 'SYNCED'
);

CREATE TABLE roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    role_name VARCHAR NOT NULL UNIQUE,
    last_modified_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    sync_status VARCHAR DEFAULT 'SYNCED'
);

-- 2. Create Dependent Tables

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username VARCHAR NOT NULL UNIQUE,
    password_hash VARCHAR NOT NULL,
    role_id UUID REFERENCES roles(id),
    full_name VARCHAR,
    transporter_name VARCHAR(150),
    mobile_number VARCHAR(20),
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    last_modified_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    sync_status VARCHAR DEFAULT 'SYNCED'
);

CREATE TABLE transactions (
    transaction_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vehicle_id UUID REFERENCES vehicles(vehicle_id),
    plate_number VARCHAR,
    material_id UUID REFERENCES materials(material_id),
    entry_time TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    exit_time TIMESTAMP WITHOUT TIME ZONE,
    entry_weight DOUBLE PRECISION,
    exit_weight DOUBLE PRECISION,
    net_weight DOUBLE PRECISION,
    material_type VARCHAR,
    entry_material_type VARCHAR,
    exit_material_type VARCHAR,
    exit_material_id UUID REFERENCES materials(material_id),
    entry_image VARCHAR,
    exit_image VARCHAR,
    status VARCHAR DEFAULT 'IN',
    barrier_opened BOOLEAN DEFAULT FALSE,
    rate_per_kg DOUBLE PRECISION,
    total_amount DOUBLE PRECISION,
    total_amount_final DOUBLE PRECISION,
    payment_mode VARCHAR,
    payment_status VARCHAR,
    royalty_number VARCHAR,
    royalty_weight DOUBLE PRECISION,
    lease_name VARCHAR,
    destination_place VARCHAR,
    rst_number VARCHAR,
    royalty_rate DOUBLE PRECISION,
    royalty_amount DOUBLE PRECISION,
    driver_amount DOUBLE PRECISION,
    weighing_charge DOUBLE PRECISION,
    truck_type VARCHAR,
    last_modified_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    sync_status VARCHAR DEFAULT 'SYNCED'
);

CREATE TABLE vehicle_entry (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plate_number VARCHAR,
    entry_time TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    image_path VARCHAR,
    source VARCHAR,
    status VARCHAR,
    last_modified_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    sync_status VARCHAR DEFAULT 'SYNCED'
);

CREATE TABLE barrier_logs (
    log_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transaction_id UUID REFERENCES transactions(transaction_id),
    action VARCHAR(20),
    action_time TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    entry_material_id UUID REFERENCES materials(material_id),
    exit_material_id UUID REFERENCES materials(material_id),
    rate_per_kg DOUBLE PRECISION,
    total_amount DOUBLE PRECISION,
    payment_mode VARCHAR(20),
    payment_status VARCHAR(20) DEFAULT 'PENDING',
    lease_name VARCHAR(150),
    destination_place VARCHAR(150),
    last_modified_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    sync_status VARCHAR DEFAULT 'SYNCED'
);

CREATE TABLE royalty_rates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    material_id UUID REFERENCES materials(material_id),
    tyre_count INTEGER NOT NULL,
    rate_per_kg DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    description VARCHAR(100),
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    last_modified_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    sync_status VARCHAR DEFAULT 'SYNCED'
);

-- Turn OFF Row Level Security (RLS) entirely so your local sync manager and anonymous Vercel frontend have full unrestriced access to the database.
ALTER TABLE vehicles DISABLE ROW LEVEL SECURITY;
ALTER TABLE materials DISABLE ROW LEVEL SECURITY;
ALTER TABLE owners DISABLE ROW LEVEL SECURITY;
ALTER TABLE roles DISABLE ROW LEVEL SECURITY;
ALTER TABLE users DISABLE ROW LEVEL SECURITY;
ALTER TABLE transactions DISABLE ROW LEVEL SECURITY;
ALTER TABLE vehicle_entry DISABLE ROW LEVEL SECURITY;
ALTER TABLE barrier_logs DISABLE ROW LEVEL SECURITY;
ALTER TABLE royalty_rates DISABLE ROW LEVEL SECURITY;
