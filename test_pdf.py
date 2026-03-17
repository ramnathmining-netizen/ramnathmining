import requests
import base64

# Dummy PDF string just for testing the API endpoint
dummy_pdf = b"%PDF-1.4\n1 0 obj\n<<\n/Title (Dummy PDF)\n>>\nendobj\ntrailer\n<<\n/Root 1 0 R\n>>\n%%EOF"
pdf_b64 = base64.b64encode(dummy_pdf).decode('utf-8')
file_data = f"data:application/pdf;base64,{pdf_b64}"

chat_id = "919000000000@c.us" # Replace with user's number in real test
payload = {
    "chatId": chat_id,
    "file": file_data,
    "fileName": "test.pdf",
    "caption": "Test PDF"
}

r = requests.post("http://localhost:3000/api/sendFile",
    headers={
        "Content-Type": "application/json",
        "X-Api-Key": "ramnath123"
    },
    json=payload
)

print(r.status_code)
print(r.text)
