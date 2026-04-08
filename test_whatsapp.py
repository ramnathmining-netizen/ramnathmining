import requests

WAHA_URL = "http://localhost:3000"
WAHA_API_KEY = "ramnath123"

# Replace this with your actual phone number, including the country code (e.g., 91 followed by 10 digits)
PHONE_NUMBER = "919558820625" 

def test_waha_message():
    chat_id = f"{PHONE_NUMBER}@c.us"
    payload = {
        "chatId": chat_id,
        "text": "RECEIPT SUMMARY:\nVehicle: TEST NO\nNet Wt: 25.4 tonne\nTotal: Rs.3000\n\n(Note: PDF attachment cannot be sent via the free WAHA version, but the system accurately sent this summary text instead!)",
        "session": "default"
    }

    print(f"Sending test message to {chat_id}...")
    
    try:
        response = requests.post(
            f"{WAHA_URL}/api/sendText",
            headers={
                "Content-Type": "application/json",
                "X-Api-Key": WAHA_API_KEY
            },
            json=payload,
            timeout=15
        )
        
        if response.status_code in [200, 201]:
            print("✅ Message sent successfully!")
        else:
            print(f"❌ Failed to send. Status Code: {response.status_code}")
            print(f"Error Details: {response.text}")
            
    except Exception as e:
        print(f"❌ Request failed: {e}")

if __name__ == "__main__":
    test_waha_message()
