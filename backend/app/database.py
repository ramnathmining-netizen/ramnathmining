import os
import sys
from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

load_dotenv()

# Read from .env, fallback to previous hardcoded for safety
DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://postgres:user@localhost:5432/mining_db")

if not DATABASE_URL:
    print("❌ ERROR: DATABASE_URL not configured!")
    print("Set DATABASE_URL in .env file or as environment variable")
    sys.exit(1)

# Fix for SQLAlchemy connecting to Render/Supabase postgres DBs
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql://", 1)

engine = create_engine(DATABASE_URL)
SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine
)

Base = declarative_base()

# ✅ ADD THIS FUNCTION (VERY IMPORTANT)
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()