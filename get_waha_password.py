import subprocess
import re

def get_waha_password():
    print("Looking for running WAHA container...")
    try:
        container_id = subprocess.check_output(
            ['docker', 'ps', '-q', '-l']
        ).decode('utf-8').strip()

        if not container_id:
            print("❌ No Docker containers found.")
            return

        print(f"Fetching logs from container {container_id}...")
        logs = subprocess.check_output(
            ['docker', 'logs', container_id], 
            stderr=subprocess.STDOUT
        ).decode('utf-8')

        match = re.search(r'WAHA_DASHBOARD_PASSWORD=([a-f0-9]+)', logs)
        if match:
            pwd = match.group(1)
            print("\n" + "="*50)
            print("✅ FOUND WAHA CREDENTIALS:")
            print("\nDashboard: http://localhost:3000/dashboard")
            print("Username : admin")
            print(f"Password : {pwd}")
            print("="*50 + "\n")
        else:
            print("❌ Password not found in container logs.")

    except Exception as e:
        print(f"❌ Error: {str(e)}")

if __name__ == "__main__":
    get_waha_password()
