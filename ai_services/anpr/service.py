import os
import cv2
import re
import numpy as np
from pathlib import Path
from fastapi import FastAPI, UploadFile, File
from ultralytics import YOLO
from google import genai
from google.genai import types

app = FastAPI()

# --- CONFIGURATION ---
# Replace with your key from https://aistudio.google.com/
GEMINI_API_KEY = "AIzaSyADZm1BHlqJ4Bsk-WjTmtfFqZ5sPWnJEFY"  #AIzaSyADZm1BHlqJ4Bsk-WjTmtfFqZ5sPWnJEFY , AIzaSyAMmoXKa_n_F_ATNARHy8RJJfFhUIzOeKM
client = genai.Client(api_key=GEMINI_API_KEY)

# Use Pathlib to find the model in the same folder as this script
BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "license_plate_detector.pt"

# Load YOLO Model
model = YOLO(str(MODEL_PATH))

def format_indian_plate(text):
    """Cleans text and validates against Indian plate regex."""
    text = text.upper().replace(" ", "").replace("IND", "")
    text = re.sub(r'[^A-Z0-9]', '', text)
    # Standard Indian Format: State(2) + RTO(2) + Series(1-2) + Number(4)
    plate_pattern = re.findall(r'[A-Z]{2}[0-9]{2}[A-Z]{1,2}[0-9]{4}', text)
    return (plate_pattern[0], True) if plate_pattern else (text, False)

@app.post("/detect-plate")
async def detect_plate(file: UploadFile = File(...)):
    contents = await file.read()
    nparr = np.frombuffer(contents, np.uint8)
    img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)

    if img is None:
        return {"error": "Invalid image"}

    # 1. Detect Plate with YOLO
    results = model(img)
    final_response = {"plate_number": "NOT_FOUND", "confidence": 0.0, "is_valid": False}

    for result in results:
        for box in result.boxes:
            conf = float(box.conf[0])
            if conf < 0.4: continue 

            # 2. Crop the Plate
            x1, y1, x2, y2 = map(int, box.xyxy[0])
            h, w = img.shape[:2]
            plate_crop = img[max(0, y1-5):min(h, y2+5), max(0, x1-5):min(w, x2+5)]

            # 3. OCR with Gemini API (Free Tier)
            _, buffer = cv2.imencode(".jpg", plate_crop)
            try:
                response = client.models.generate_content(
                    model="gemini-2.5-flash-lite",
                    contents=[
                        "Extract the license plate number. Return only the text.",
                        types.Part.from_bytes(data=buffer.tobytes(), mime_type="image/jpeg")
                    ]
                )
                
                raw_text = response.text.strip()
                clean_plate, valid_status = format_indian_plate(raw_text)

                final_response = {
                    "plate_number": clean_plate,
                    "confidence": round(conf, 2),
                    "is_valid": valid_status,
                    "provider": "Gemini-Flash-Lite"
                }
                break # Success, stop processing other boxes

            except Exception as e:
                return {"error": f"Gemini API Error: {str(e)}"}

    return final_response

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8001)

#======================================================================================

