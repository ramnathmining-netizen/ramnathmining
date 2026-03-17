import random
import time

def read_weight():
    time.sleep(1)
    weight = random.randint(10000, 45000)
    print(f"⚖️ Dummy Weighbridge Weight: {weight} KG")
    return weight


"""
import serial
import time
import re

SERIAL_PORT = "COM11"
BAUD_RATE = 2400

def read_weight():
    try:
        ser = serial.Serial(
            SERIAL_PORT,
            BAUD_RATE,
            bytesize=serial.EIGHTBITS,
            parity=serial.PARITY_NONE,
            stopbits=serial.STOPBITS_ONE,
            timeout=1
        )

        time.sleep(2)  # Allow buffer to fill

        weight = None
        attempts = 5

        for _ in range(attempts):
            raw = ser.readline().decode(errors="ignore").strip()
            print(f"📥 Raw Weight Data: '{raw}'")

            if raw:
                match = re.search(r"\d+", raw)
                if match:
                    weight = float(match.group())
                    break

        ser.close()

        if weight is None:
            raise Exception("No valid weight received")

        return weight

    except Exception as e:
        print(f"❌ Serial Read Error: {e}")
        raise
"""