import requests
import json
import os

url = "http://localhost:3000/api/sessions/default/auth/qr?format=raw"
headers = {
    "accept": "image/png"
}

try:
    response = requests.get(url, headers=headers)
    if response.status_code == 200:
        artifact_dir = r"C:\Users\prerana\.gemini\antigravity\brain\67582c74-4ec0-46ab-a1d3-0597a236b5fa"
        path = os.path.join(artifact_dir, "waha_qr.png")
        with open(path, "wb") as f:
            f.write(response.content)
        print("QR Code saved successfully to artifacts.")
    else:
        print("Status Code:", response.status_code)
        
        # fallback to get base64 string and decode
        url2 = "http://localhost:3000/api/sessions/default/auth/qr"
        response2 = requests.get(url2)
        if response2.status_code == 200:
            import base64
            data = response2.json()
            if "data" in data and "," in data["data"]:
                img_b64 = data["data"].split(",")[1]
            else:
                img_b64 = data.get("data", "")
            if img_b64:
                artifact_dir = r"C:\Users\prerana\.gemini\antigravity\brain\67582c74-4ec0-46ab-a1d3-0597a236b5fa"
                path = os.path.join(artifact_dir, "waha_qr.png")
                with open(path, "wb") as f:
                    f.write(base64.b64decode(img_b64))
                print("QR Code saved via JSON.")
            else:
                print("No base64 data found.")
        else:
             print("JSON Status Code:", response2.status_code)
except Exception as e:
    print("Error:", e)
