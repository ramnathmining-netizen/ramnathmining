"""
app/utils.py — Shared utility functions used across the backend.
Used by: material_api.py, anpr.py
"""

import uuid
import shutil
from pathlib import Path
from fastapi import UploadFile

UPLOAD_DIR = Path("uploads")
UPLOAD_DIR.mkdir(exist_ok=True)


def save_image(file: UploadFile, prefix: str = "img") -> str:
    """
    Save an uploaded image to disk with a UUID to prevent filename collisions.

    OLD (bug): prefix_originalfilename.jpg  → collision if same truck uploads twice
    FIXED:     prefix_uuid4hex.jpg          → always unique

    Returns the relative file path as a string.
    """
    ext       = Path(file.filename).suffix if file.filename else ".jpg"
    filename  = f"{prefix}_{uuid.uuid4().hex}{ext}"
    file_path = UPLOAD_DIR / filename

    with file_path.open("wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    return str(file_path)


def normalize_plate(plate: str) -> str:
    """Strip spaces/dashes and uppercase. 'GJ 16 AB 1234' -> 'GJ16AB1234'"""
    return plate.replace(" ", "").replace("-", "").upper()
