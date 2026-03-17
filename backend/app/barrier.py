import time

def open_barrier():
    print("🟢 Barrier OPEN")
    time.sleep(5)
    close_barrier()

def close_barrier():
    print("🔴 Barrier CLOSED")
