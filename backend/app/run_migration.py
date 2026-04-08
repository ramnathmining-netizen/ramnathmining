"""
run_migration.py — Run this ONCE from your project root to fix the DB schema.

Usage:
    cd F:\minin_ai_system\backend
    python run_migration.py
"""

from app.database import engine

SQL = """
ALTER TABLE barrier_logs
    ADD COLUMN IF NOT EXISTS entry_material_id   INTEGER,
    ADD COLUMN IF NOT EXISTS exit_material_id    INTEGER,
    ADD COLUMN IF NOT EXISTS rate_per_kg         FLOAT,
    ADD COLUMN IF NOT EXISTS total_amount        FLOAT,
    ADD COLUMN IF NOT EXISTS payment_mode        VARCHAR(20),
    ADD COLUMN IF NOT EXISTS payment_status      VARCHAR(20) DEFAULT 'PENDING',
    ADD COLUMN IF NOT EXISTS lease_name          VARCHAR(150),
    ADD COLUMN IF NOT EXISTS destination_place   VARCHAR(150);

ALTER TABLE vehicles
    ADD COLUMN IF NOT EXISTS transporter_name    VARCHAR(150),
    ADD COLUMN IF NOT EXISTS owner_name          VARCHAR(150),
    ADD COLUMN IF NOT EXISTS owner_mobile        VARCHAR(30),
    ADD COLUMN IF NOT EXISTS number_of_tyres     INTEGER;

ALTER TABLE transactions
    ADD COLUMN IF NOT EXISTS rate_per_kg         FLOAT,
    ADD COLUMN IF NOT EXISTS total_amount        FLOAT,
    ADD COLUMN IF NOT EXISTS payment_mode        VARCHAR(20),
    ADD COLUMN IF NOT EXISTS payment_status      VARCHAR(20),
    ADD COLUMN IF NOT EXISTS royalty_number      VARCHAR(100),
    ADD COLUMN IF NOT EXISTS royalty_weight      FLOAT,
    ADD COLUMN IF NOT EXISTS destination_place   VARCHAR(150),
    ADD COLUMN IF NOT EXISTS lease_name          VARCHAR(150),
    ADD COLUMN IF NOT EXISTS plate_number        VARCHAR(50),
    ADD COLUMN IF NOT EXISTS exit_material_id    INTEGER;
"""

def run():
    with engine.connect() as conn:
        for statement in SQL.strip().split(";"):
            stmt = statement.strip()
            if stmt:
                conn.execute(__import__("sqlalchemy").text(stmt))
                print(f"✅ Executed: {stmt[:60]}…")
        conn.commit()
    print("\n✅ Migration complete. Restart uvicorn now.")

if __name__ == "__main__":
    run()
