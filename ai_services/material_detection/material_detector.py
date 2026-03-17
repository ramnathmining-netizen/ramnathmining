import cv2
from ultralytics import YOLO
from pathlib import Path
from db import get_db   # must return psycopg2 connection

# =========================
# MODEL CONFIG
# =========================
MODEL_PATH = Path(
    r"F:\minin_ai_system\ai_services\material_detection\runs\detect\train5\weights\best.pt"
)

CONF_THRESHOLD = 0.4

model = YOLO(str(MODEL_PATH))


# =====================================================
# ENTRY MATERIAL DETECTION
# =====================================================
def detect_entry_material(transaction_id: int, image_path: str):

    img = cv2.imread(image_path)
    if img is None:
        return {"error": "Invalid image path"}

    results = model(img)

    best = None
    for r in results:
        for box in r.boxes:
            conf = float(box.conf[0])
            cls_id = int(box.cls[0])
            label = model.names[cls_id]

            if conf >= CONF_THRESHOLD:
                if not best or conf > best["confidence"]:
                    best = {"material": label, "confidence": round(conf, 2)}

    if not best:
        return {"material": "UNKNOWN", "confidence": 0.0}

    # =========================
    # DATABASE SECTION
    # =========================
    conn = get_db()
    cur = conn.cursor()

    # 🔴 THIS IS WHERE YOUR QUERY GOES
    cur.execute(
        "SELECT material_id FROM materials WHERE material_name = %s",
        (best["material"],)
    )
    row = cur.fetchone()

    if not row:
        cur.close()
        conn.close()
        return {"error": "Material not found in DB"}

    material_id = row[0]

    entry_image_name = f"entry_material_{transaction_id}.jpg"
    cv2.imwrite(f"images/{entry_image_name}", img)

    cur.execute("""
        UPDATE transactions
        SET
            material_id = %s,
            material_type = %s,
            entry_image = %s,
            status = 'MATERIAL_DETECTED'
        WHERE transaction_id = %s
    """, (
        material_id,
        best["material"],
        entry_image_name,
        transaction_id
    ))

    conn.commit()
    cur.close()
    conn.close()

    return {
        "status": "ENTRY_MATERIAL_SAVED",
        "material": best["material"],
        "confidence": best["confidence"]
    }


# =====================================================
# EXIT MATERIAL VERIFICATION
# =====================================================
def detect_exit_material(transaction_id: int, image_path: str):

    img = cv2.imread(image_path)
    if img is None:
        return {"error": "Invalid image path"}

    results = model(img)

    best = None
    for r in results:
        for box in r.boxes:
            conf = float(box.conf[0])
            cls_id = int(box.cls[0])
            label = model.names[cls_id]

            if conf >= CONF_THRESHOLD:
                if not best or conf > best["confidence"]:
                    best = {"material": label, "confidence": round(conf, 2)}

    if not best:
        return {"material": "UNKNOWN", "confidence": 0.0}

    conn = get_db()
    cur = conn.cursor()

    # Get entry material
    cur.execute(
        "SELECT material_id, material_type FROM transactions WHERE transaction_id = %s",
        (transaction_id,)
    )
    tx = cur.fetchone()

    if not tx:
        cur.close()
        conn.close()
        return {"error": "Transaction not found"}

    entry_material_id, entry_material_name = tx

    exit_image_name = f"exit_material_{transaction_id}.jpg"
    cv2.imwrite(f"images/{exit_image_name}", img)

    # Compare entry vs exit
    i
