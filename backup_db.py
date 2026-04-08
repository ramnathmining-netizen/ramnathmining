import os
import subprocess
from datetime import datetime
from supabase import create_client, Client

# --- Configuration ---
DB_NAME = "mining_db"
DB_USER = "postgres"
DB_PASS = "user" # Replace with your actual DB password
DB_HOST = "localhost"
DB_PORT = "5432"

import os
from dotenv import load_dotenv

load_dotenv('backend/.env')

# --- Supabase Configuration ---
SUPABASE_URL = os.environ.get("SUPABASE_URL", "https://iaqoaugunnvweicupncr.supabase.co")
SUPABASE_KEY = os.environ.get("SUPABASE_KEY", "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlhcW9hdWd1bm52d2VpY3VwbmNyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU2NjE1NDUsImV4cCI6MjA5MTIzNzU0NX0.ohtjfEWEL1SEzMV2HMWe3Ze4H-s7sHnGk4T6ai1F2CE")
SUPABASE_BUCKET = "database-backups"

# Initialize Supabase client
supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

# Where to temporarily save the backup on your computer
BACKUP_DIR = "./temp_backups"
os.makedirs(BACKUP_DIR, exist_ok=True)

# Generate a filename with the current date and time
timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
backup_file = os.path.join(BACKUP_DIR, f"{DB_NAME}_backup_{timestamp}.sql")

def perform_db_backup():
    """Runs pg_dump to create a backup file."""
    print(f"Starting backup for database: {DB_NAME}")
    
    # Set the password in environment for pg_dump
    os.environ['PGPASSWORD'] = DB_PASS
    
    # Path to pg_dump executable (You might need to adjust this depending on your PostgreSQL installation on Windows, e.g., "C:\\Program Files\\PostgreSQL\\15\\bin\\pg_dump.exe")
    # For now, we assume it's in the system PATH.
    pg_dump_cmd = [
        "pg_dump",
        "-h", DB_HOST,
        "-p", DB_PORT,
        "-U", DB_USER,
        "-F", "c", # Custom format (compressed)
        "-b",      # Include large objects
        "-v",      # Verbose mode
        "-f", backup_file,
        DB_NAME
    ]

    try:
        subprocess.run(pg_dump_cmd, check=True)
        print(f"✅ Backup successful! Saved locally at: {backup_file}")
        return True
    except subprocess.CalledProcessError as e:
        print(f"❌ Backup failed: {e}")
        return False
    finally:
        # Clear password from environment
        if 'PGPASSWORD' in os.environ:
            del os.environ['PGPASSWORD']

def upload_to_supabase():
    """Uploads the file to Supabase Storage."""
    print("Uploading to Supabase Storage...")
    
    file_name = os.path.basename(backup_file)
    
    try:
        supabase.storage.from_(SUPABASE_BUCKET).upload(
            path=file_name,
            file=backup_file,
            file_options={"content-type": "application/sql"}
        )
            
        print(f"✅ Upload successful! File path in bucket: {file_name}")
        
        # Clean up local file after successful upload
        os.remove(backup_file)
        print("Local temporary backup file removed.")
        
    except Exception as e:
       print(f"❌ Supabase upload failed: {e}")

if __name__ == "__main__":
    if perform_db_backup():
        upload_to_supabase()
