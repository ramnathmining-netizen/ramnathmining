import requests
import time

url = "http://localhost:3000/api/sessions/start"
payload = {
    "name": "default"
}
headers = {
    "Content-Type": "application/json",
    "X-Api-Key": "ramnath123"
}

print("Waiting for WAHA Server to initialize...")
for i in range(15):
    try:
        response = requests.post(url, json=payload, headers=headers)
        if response.status_code in [200, 201]:
            print("\n==========================================")
            print("SUCCESS: WAHA RUNNING SUCCESSFULLY!")
            print("Session active! Please connect WhatsApp number: 9033857019 in dashboard.")
            print("==========================================\n")
            break
        elif response.status_code == 422: # Session already exists in WAHA Core
            print("\n==========================================")
            print("SUCCESS: WAHA RUNNING SUCCESSFULLY!")
            print("Session active! Please connect WhatsApp number: 9033857019 in dashboard.")
            print("==========================================\n")
            break
        else:
            print(f"Status Code: {response.status_code}, Retrying...")
    except requests.exceptions.RequestException:
        print(".", end="", flush=True)
    time.sleep(2)
else:
    print("\nError: Could not connect to WAHA server after multiple attempts.")
