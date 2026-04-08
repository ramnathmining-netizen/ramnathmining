import requests
import base64

WAHA_URL = "http://localhost:3000"
WAHA_API_KEY = "ramnath123"

# Replace this with the user's phone number
PHONE_NUMBER = "919033857019" 

def test_waha_pdf():
    chat_id = f"{PHONE_NUMBER}@c.us"

    # Create dummy pdf
    pdf_content = b"%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R >>\nendobj\n4 0 obj\n<< /Length 0 >>\nstream\nendstream\nendobj\nxref\n0 5\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \n0000000213 00000 n \ntrailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n264\n%%EOF"
    pdf_b64 = base64.b64encode(pdf_content).decode('utf-8')
    file_data = f"data:application/pdf;base64,{pdf_b64}"

    payload = {
        "chatId": chat_id,
        "session": "default",
        "file": file_data,
        "fileName": "slip.pdf",
        "caption": "Test PDF Document"
    }

    try:
        response = requests.post(
            f"{WAHA_URL}/api/sendFile",
            headers={
                "Content-Type": "application/json",
                "X-Api-Key": WAHA_API_KEY
            },
            json=payload,
            timeout=15
        )
        
        print("Status Code:", response.status_code)
        print("Response:", response.text)
            
    except Exception as e:
        print(f"❌ Request failed: {e}")

if __name__ == "__main__":
    test_waha_pdf()
