# backend/app/barrier.py                           #nodeMCU: "192.168.150.243" , ESP32: 192.168.150.35

# backend/app/barrier.py

import requests

ESP32_IP = "192.168.150.244"

def open_barrier_hardware():
    """Send pulse to ESP32 to trigger relay"""
    try:
        url = f"http://{ESP32_IP}/barrier/open"

        print(f"🔵 Sending barrier command → {url}")

        response = requests.get(url, timeout=3)

        if response.status_code == 200:
            print("🟢 Barrier Trigger Sent Successfully")
            return True
        else:
            print("🔴 Barrier responded but status not OK")

    except Exception as e:
        print(f"🔴 Hardware communication error: {e}")

    return False


def open_barrier():
    return open_barrier_hardware()


def close_barrier():
    print("Barrier auto closes via hardware timer")

"""
import time

def open_barrier():
    print("🟢 Barrier OPEN")
    time.sleep(5)
    close_barrier()

def close_barrier():
    print("🔴 Barrier CLOSED")
"""