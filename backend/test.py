#from twilio.rest import Client

# --- CONFIGURATION ---
# Find these in your Twilio Console
#account_sid = 'AC86c8ecd07455cad5eb15e405319ec06' 
#auth_token = 'ff4eb4fba2fa925f3d2dad041303334b'


from twilio.rest import Client

# --- TRIPLE CHECK THESE TWO LINES ---
# 1. Your SID MUST be exactly 34 characters and start with 'AC'
# 2. Ensure there is NO '?' or space at the end of the SID
account_sid = 'AC686c8ecd07455cad5eb15e405319ec06' # Replace 'x' with your 34th character
auth_token  = 'ff4eb4fba2fa925f3d2dad041303334b'

client = Client(account_sid, auth_token)

try:
    message = client.messages.create(
        from_='whatsapp:+14155238886',
        body='Mining Gate System: Connection Verified for 9033857019 ✅',
        to='whatsapp:+919558820625'
    )
    print(f"Success! SID: {message.sid}")
except Exception as e:
    print(f"Final Error Log: {e}")