import os

src_dir = r"f:\minin_ai_system - Copy\frontend\src"

# Careful ordering to prevent multiple replacements 
# (e.g., if we generic replaced 'blue-' first, 'blue-500' wouldn't exist)
replacements = {
    "#5e72e4": "#af2830",
    "#11cdef": "#cb343c",
    "blue-400": "red-600",
    "blue-500": "red-700",
    "blue-600": "red-800",
    "blue-50": "red-50",
    "blue-100": "red-100",
    "blue-200": "red-200",
    "indigo-500": "red-700",
    "indigo-600": "red-800",
    "bg-blue-": "bg-red-",
    "text-blue-": "text-red-",
    "border-blue-": "border-red-",
    "ring-blue-": "ring-red-",
    "shadow-blue-": "shadow-red-"
}

for root, _, files in os.walk(src_dir):
    for f in files:
        if f.endswith('.tsx') or f.endswith('.ts') or f.endswith('.css'):
            path = os.path.join(root, f)
            with open(path, 'r', encoding='utf-8') as file:
                content = file.read()
            
            new_content = content
            # Specific matches first
            for old, new in replacements.items():
                new_content = new_content.replace(old, new)
                
            if new_content != content:
                with open(path, 'w', encoding='utf-8') as file:
                    file.write(new_content)
                print(f"Updated {f}")

print("Theme update complete.")
