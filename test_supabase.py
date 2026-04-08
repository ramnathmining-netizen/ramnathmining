import sys
try:
    from supabase import create_client, Client
    SUPABASE_URL = "https://mqdmhrkfadqupkibgqzb.supabase.co"
    SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1xZG1ocmtmYWRxdXBraWJncXpiIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3MzczMzQyNSwiZXhwIjoyMDg5MzA5NDI1fQ.UtIAevFgDlCqOkACEWj7DzrgqCIAvSTOOuR-vGONEJ4"
    supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)
    
    # Try fetching buckets as a ping
    response = supabase.storage.list_buckets()
    print("SUCCESS: Supabase is successfully connected!")
    print(f"Available buckets: {[b.name for b in response]}")
except Exception as e:
    print(f"FAILED: Failed to connect to Supabase: {e}")
