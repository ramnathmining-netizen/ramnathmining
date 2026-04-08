import sys
try:
    from supabase import create_client, Client
    import os
    from dotenv import load_dotenv
    load_dotenv('backend/.env')
    
    SUPABASE_URL = os.environ.get("SUPABASE_URL", "https://iaqoaugunnvweicupncr.supabase.co")
    SUPABASE_KEY = os.environ.get("SUPABASE_KEY", "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlhcW9hdWd1bm52d2VpY3VwbmNyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU2NjE1NDUsImV4cCI6MjA5MTIzNzU0NX0.ohtjfEWEL1SEzMV2HMWe3Ze4H-s7sHnGk4T6ai1F2CE")
    supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)
    
    # Try fetching buckets as a ping
    response = supabase.storage.list_buckets()
    print("SUCCESS: Supabase is successfully connected!")
    print(f"Available buckets: {[b.name for b in response]}")
except Exception as e:
    print(f"FAILED: Failed to connect to Supabase: {e}")
