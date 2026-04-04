#!/usr/bin/env python3
"""Creates placeholder face files for demo family members."""
import os

FACES_DIR = os.path.join(os.path.dirname(__file__), "known_faces")
os.makedirs(FACES_DIR, exist_ok=True)

# Minimal 3-byte JPEG (SOI + EOI — valid enough as a placeholder)
TINY_JPEG = b"\xFF\xD8\xFF\xD9"

members = [
    "Geeta_Mother",
    "Ramesh_Father",
    "Anshuman_Son",
    "Priya_Daughter",
    "Mishu_Spouse",
    "Rahul_Friend",
]

for name in members:
    path = os.path.join(FACES_DIR, name + ".jpeg")
    if not os.path.exists(path):
        with open(path, "wb") as f:
            f.write(TINY_JPEG)
        print(f"Created: {name}")
    else:
        print(f"Exists:  {name}")

print(f"\nTotal files in known_faces: {len(os.listdir(FACES_DIR))}")
