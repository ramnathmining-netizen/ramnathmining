import cv2
import numpy as np
from pathlib import Path
from fastapi import FastAPI, UploadFile, File
from ultralytics import YOLO
from pathlib import Path

# --- CONFIGURATION ---
BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "best.pt"

# Load the Custom Model
if not MODEL_PATH.exists():
    print(f"❌ Error: {MODEL_PATH} not found. Using default YOLOv8n model for testing.")
    raise FileNotFoundError(f"Model not found at {MODEL_PATH}")
    model = YOLO("yolov8n.pt")  # fallback model
else:
    model = YOLO(str(MODEL_PATH))

app = FastAPI()

@app.post("/detect-material")
async def detect_material(file: UploadFile = File(...)):
    # Read uploaded image
    contents = await file.read()
    nparr = np.frombuffer(contents, np.uint8)
    img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)

    if img is None:
        return {"error": "Invalid image format"}

    # Run YOLO inference
    results = model(img)

    detections = []

    for result in results:
        for box in result.boxes:
            conf = float(box.conf[0])
            cls_id = int(box.cls[0])
            label = model.names[cls_id] 

            # Filter low-confidence predictions
            if conf > 0.4: 
                detections.append({
                    "material": label,
                    "confidence": round(conf, 2)
                })

    if detections:
        # Return the detection with highest confidence
        detections.sort(key=lambda x: x['confidence'], reverse=True)
        return detections[0]

    return {"material": "EMPTY/UNKNOWN", "confidence": 0.0}

# --- RUN SERVER ---
if __name__ == "__main__":
    import uvicorn
    # Port 8001 is used here; you can change it if needed
    uvicorn.run(app, host="127.0.0.1", port=8002)
#====================================================================#

#========== DETECT MATERIAL FROM CAMERA =====================#

@app.post("/detect-material-from-camera")
async def detect_material_from_camera():

    RTSP_URL = "rtsp://admin:admin@192.168.1.120:554/cam/realmonitor?channel=1&subtype=0"

    cap = cv2.VideoCapture(RTSP_URL)

    ret, frame = cap.read()
    cap.release()

    if not ret:
        return {"error": "Camera frame not captured"}

    results = model(frame)

    detections = []

    for result in results:
        for box in result.boxes:
            conf = float(box.conf[0])
            cls_id = int(box.cls[0])
            label = model.names[cls_id]

            if conf > 0.4:
                detections.append({
                    "material": label,
                    "confidence": round(conf, 2)
                })

    if detections:
        detections.sort(key=lambda x: x['confidence'], reverse=True)
        return detections[0]

    return {"material": "Empty", "confidence": 0.0}
