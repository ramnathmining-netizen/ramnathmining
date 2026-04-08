import schedule
import time
import subprocess
import os

# Path to the backup script
BACKUP_SCRIPT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "backup_db.py")

def run_backup():
    print(f"[{time.strftime('%Y-%m-%d %H:%M:%S')}] Starting scheduled backup...")
    try:
        # Run the backup_db.py script
        result = subprocess.run(["python", BACKUP_SCRIPT], check=True, capture_output=True, text=True)
        print(result.stdout)
        print(f"[{time.strftime('%Y-%m-%d %H:%M:%S')}] Scheduled backup completed successfully.")
    except subprocess.CalledProcessError as e:
        print(f"[{time.strftime('%Y-%m-%d %H:%M:%S')}] Error during scheduled backup:")
        print(e.stdout)
        print(e.stderr)
    except Exception as e:
        print(f"[{time.strftime('%Y-%m-%d %H:%M:%S')}] Unexpected error: {e}")

# Schedule for 10 AM and 7 PM (19:00) daily
schedule.every().day.at("10:00").do(run_backup)
schedule.every().day.at("19:00").do(run_backup)

print("Backup scheduler started.")
print("The database backup will run daily at 10:00 AM and 07:00 PM.")
print("Make sure this terminal stays open. Press Ctrl+C to stop.")

if __name__ == "__main__":
    while True:
        schedule.run_pending()
        time.sleep(60) # Wait one minute before checking the schedule again
