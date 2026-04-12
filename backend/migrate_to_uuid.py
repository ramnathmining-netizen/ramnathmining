import uuid
from sqlalchemy import create_engine, text
from app.database import DATABASE_URL

engine = create_engine(DATABASE_URL)

def migrate_db():
    print("Starting UUID Migration on PostgreSQL...")
    with engine.begin() as conn:
        # 1. Enable uuid-ossp extension
        conn.execute(text('CREATE EXTENSION IF NOT EXISTS "uuid-ossp";'))

        # List of tables and their primary key column name
        tables = {
            "vehicles": "vehicle_id",
            "transactions": "transaction_id",
            "vehicle_entry": "id",
            "owners": "owner_id",
            "barrier_logs": "log_id",
            "materials": "material_id",
            "royalty_rates": "id",
            "roles": "id",
            "users": "id"
        }

        # List of foreign key dependencies mapping table -> [(fk_col, ref_table, ref_col)]
        fks = {
            "transactions": [
                ("vehicle_id", "vehicles", "vehicle_id"),
                ("material_id", "materials", "material_id"),
                ("exit_material_id", "materials", "material_id")
            ],
            "barrier_logs": [
                ("transaction_id", "transactions", "transaction_id"),
                ("entry_material_id", "materials", "material_id"),
                ("exit_material_id", "materials", "material_id")
            ],
            "royalty_rates": [
                ("material_id", "materials", "material_id")
            ],
            "users": [
                ("role_id", "roles", "id")
            ]
        }

        print("Step 1: Adding sync metadata columns...")
        for table in tables:
            try:
                conn.execute(text(f"ALTER TABLE {table} ADD COLUMN last_modified_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;"))
                conn.execute(text(f"ALTER TABLE {table} ADD COLUMN sync_status VARCHAR DEFAULT 'PENDING';"))
            except Exception as e:
                print(f"Columns might exist for {table}, skipping metadata add.")

        print("Step 2: Adding new UUID columns and generating UUIDs...")
        for table, pk in tables.items():
            try:
                # Add new UUID PK column
                conn.execute(text(f"ALTER TABLE {table} ADD COLUMN new_{pk} UUID DEFAULT uuid_generate_v4();"))
            except Exception as e:
                pass # Column might exist

        print("Step 3: Adding new UUID FK columns...")
        for table, fk_list in fks.items():
            for fk_col, ref_table, ref_col in fk_list:
                try:
                    conn.execute(text(f"ALTER TABLE {table} ADD COLUMN new_{fk_col} UUID;"))
                except Exception:
                    pass

        print("Step 4: Updating FK mappings...")
        for table, fk_list in fks.items():
            for fk_col, ref_table, ref_col in fk_list:
                try:
                    # Update new_fk based on integer match
                    query = f"""
                        UPDATE {table} t
                        SET new_{fk_col} = r.new_{ref_col}
                        FROM {ref_table} r
                        WHERE t.{fk_col} = r.{ref_col};
                    """
                    conn.execute(text(query))
                except Exception as e:
                    print(f"Error mapping FK for {table}.{fk_col}: {e}")

        print("Step 5: Dropping old INT columns, constraints, and renaming...")
        for table, pk in tables.items():
            try:
                # Drop default constraint on int pk if any
                conn.execute(text(f"ALTER TABLE {table} ALTER COLUMN {pk} DROP DEFAULT;"))
                # Drop primary key constraint
                conn.execute(text(f"""
                    DO $$ DECLARE
                        r RECORD;
                    BEGIN
                        FOR r IN (SELECT constraint_name 
                                  FROM information_schema.table_constraints 
                                  WHERE table_name = '{table}' AND constraint_type = 'PRIMARY KEY')
                        LOOP
                            EXECUTE 'ALTER TABLE {table} DROP CONSTRAINT ' || r.constraint_name || ' CASCADE';
                        END LOOP;
                    END $$;
                """))
                # Drop original pk column
                conn.execute(text(f"ALTER TABLE {table} DROP COLUMN {pk} CASCADE;"))
                # Rename new pk column
                conn.execute(text(f"ALTER TABLE {table} RENAME COLUMN new_{pk} TO {pk};"))
                # Set as primary key
                conn.execute(text(f"ALTER TABLE {table} ADD PRIMARY KEY ({pk});"))
            except Exception as e:
                print(f"Error processing PK swap on {table}: {e}")

        for table, fk_list in fks.items():
            for fk_col, ref_table, ref_col in fk_list:
                try:
                    # Drop original fk column if it still exists
                    conn.execute(text(f"ALTER TABLE {table} DROP COLUMN {fk_col} CASCADE;"))
                    # Rename new fk column
                    conn.execute(text(f"ALTER TABLE {table} RENAME COLUMN new_{fk_col} TO {fk_col};"))
                    # Add FK constraint
                    conn.execute(text(f"ALTER TABLE {table} ADD CONSTRAINT fk_{table}_{fk_col} FOREIGN KEY ({fk_col}) REFERENCES {ref_table} ({ref_col});"))
                except Exception as e:
                    print(f"Error swapping FK {fk_col} on {table}: {e}")
                    
    print("✅ Migration to UUID and Sync metadata complete!")

if __name__ == "__main__":
    migrate_db()
