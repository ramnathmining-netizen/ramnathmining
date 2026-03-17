"""
seed_db.py — Run once to populate mining_db with all required base data.

Usage:
    python seed_db.py

Safe to re-run: all inserts use ON CONFLICT DO NOTHING.
"""

import psycopg2

DB_CONFIG = {
    "dbname":   "mining_db",
    "user":     "postgres",
    "password": "user",
    "host":     "localhost"
}


def seed_data():
    conn = psycopg2.connect(**DB_CONFIG)
    cur  = conn.cursor()

    try:
        # ══════════════════════════════════════════════════════════
        # 1. ROLES
        # ══════════════════════════════════════════════════════════
        print("Seeding Roles...")
        cur.execute("""
            INSERT INTO roles (role_name) VALUES
                ('admin'), ('operator'), ('client')
            ON CONFLICT DO NOTHING;
        """)

        cur.execute("SELECT id FROM roles WHERE role_name = 'admin';")
        admin_role_id = cur.fetchone()[0]
        cur.execute("SELECT id FROM roles WHERE role_name = 'operator';")
        op_role_id = cur.fetchone()[0]
        cur.execute("SELECT id FROM roles WHERE role_name = 'client';")
        client_role_id = cur.fetchone()[0]

        # ══════════════════════════════════════════════════════════
        # 2. USERS  (plain text passwords to match auth_api.py)
        # Hash with bcrypt before going to production!
        # ══════════════════════════════════════════════════════════
        print("Seeding Users...")
        cur.execute("""
            INSERT INTO users (username, password_hash, role_id, full_name) VALUES
                ('admin',    'admin123',  %s, 'System Administrator'),
                ('operator', 'op123',     %s, 'Gate Operator 01'),
                ('client',   'client123', %s, 'Client Viewer')
            ON CONFLICT (username) DO NOTHING;
        """, (admin_role_id, op_role_id, client_role_id))

        # ══════════════════════════════════════════════════════════
        # 3. MATERIALS + RATES
        # CRITICAL — billing calculation breaks without these
        # material_name must match exactly what your YOLO model outputs
        # ══════════════════════════════════════════════════════════
        print("Seeding Materials...")
        cur.execute("""
            INSERT INTO materials (material_name, rate_per_kg) VALUES
                ('Lignite',        2.50),
                ('Sand',           0.80),
                ('Fine Sand',      1.20),
                ('Gravel',         1.50),
                ('Stone',          1.00),
                ('Crushed Stone',  1.10),
                ('Coal',           3.00),
                ('Soil',           0.50),
                ('Marble',         5.00),
                ('Empty',          0.00)
            ON CONFLICT (material_name) DO NOTHING;
        """)

        # ══════════════════════════════════════════════════════════
        # 4. OWNERS
        # Required for: pending payments report, fleet registration,
        # running balance updates in crud.py billing logic
        # ══════════════════════════════════════════════════════════
        print("Seeding Owners...")
        cur.execute("""
            INSERT INTO owners (owner_name, mobile_number, payment_cycle, running_balance) VALUES
                ('Ramnath Patel',    '9876543210', 'DAILY',   0),
                ('Suresh Transport', '9823456789', 'WEEKLY',  0),
                ('Mahesh Minerals',  '9812345678', '15_DAYS', 0),
                ('Ganesh Carriers',  '9800123456', 'MONTHLY', 0),
                ('Prakash Mines',    '9798765432', 'DAILY',   0)
            ON CONFLICT DO NOTHING;
        """)

        cur.execute("SELECT owner_id FROM owners WHERE owner_name = 'Ramnath Patel';")
        o1 = cur.fetchone()[0]
        cur.execute("SELECT owner_id FROM owners WHERE owner_name = 'Suresh Transport';")
        o2 = cur.fetchone()[0]
        cur.execute("SELECT owner_id FROM owners WHERE owner_name = 'Mahesh Minerals';")
        o3 = cur.fetchone()[0]
        cur.execute("SELECT owner_id FROM owners WHERE owner_name = 'Ganesh Carriers';")
        o4 = cur.fetchone()[0]
        cur.execute("SELECT owner_id FROM owners WHERE owner_name = 'Prakash Mines';")
        o5 = cur.fetchone()[0]

        # ══════════════════════════════════════════════════════════
        # 5. VEHICLES (Sample registered fleet)
        # plate_number must match INDIAN_PLATE_REGEX in anpr.py:
        # ^[A-Z]{2}\d{2}[A-Z]{1,2}\d{4}$
        # ══════════════════════════════════════════════════════════
        print("Seeding Vehicles...")
        cur.execute("""
            INSERT INTO vehicles
                (plate_number, transporter_name, owner_name, owner_mobile, number_of_tyres, owner_id)
            VALUES
                ('GJ16AA1111', 'Ramnath Transport', 'Ramnath Patel',    '9876543210', 10, %s),
                ('GJ16BB2222', 'Suresh Transport',  'Suresh Transport', '9823456789', 12, %s),
                ('GJ16CC3333', 'Mahesh Carriers',   'Mahesh Minerals',  '9812345678', 10, %s),
                ('GJ16DD4444', 'Ganesh Logistics',  'Ganesh Carriers',  '9800123456', 14, %s),
                ('GJ16EE5555', 'Prakash Transport', 'Prakash Mines',    '9798765432', 10, %s),
                ('GJ16FF6666', 'Suresh Transport',  'Suresh Transport', '9823456789', 12, %s),
                ('GJ16GG7777', 'Ramnath Transport', 'Ramnath Patel',    '9876543210', 10, %s),
                ('GJ16HH8888', 'Mahesh Carriers',   'Mahesh Minerals',  '9812345678', 10, %s)
            ON CONFLICT (plate_number) DO NOTHING;
        """, (o1, o2, o3, o4, o5, o2, o1, o3))

        # ══════════════════════════════════════════════════════════
        # COMMIT
        # ══════════════════════════════════════════════════════════
        conn.commit()

        # Summary
        for table in ['roles', 'users', 'materials', 'owners', 'vehicles']:
            cur.execute(f"SELECT COUNT(*) FROM {table};")
            print(f"  {table:<12}: {cur.fetchone()[0]} rows")

        print("\nDatabase seeded successfully! System is ready.")

    except Exception as e:
        print(f"Error seeding database: {e}")
        conn.rollback()
        raise
    finally:
        cur.close()
        conn.close()


if __name__ == "__main__":
    seed_data()
