from flask import Flask, request, jsonify, send_file
from flask_cors import CORS
import os
import base64
import cv2
import numpy as np
from datetime import datetime
import json

from object_detect import detect_objects
from face_recognizer import recognize_face, known_names, KNOWN_FACES_DIR
from episodic_memory import (
    create_episode,
    query_memory,
    generate_response,
    load_memory,
    MEMORY_FILE
)

app = Flask(__name__)
CORS(app, resources={r"/*": {"origins": "*"}})

BASE_DIR = os.path.dirname(__file__)
UPLOAD_FOLDER = os.path.join(BASE_DIR, "uploads")
os.makedirs(UPLOAD_FOLDER, exist_ok=True)


# ----------------------------------------
# HEALTH CHECK / STATUS ROUTE
# ----------------------------------------
@app.route("/", methods=["GET"])
def home():
    memory = load_memory()
    return jsonify({
        "status": "Sahayak Cloud Running",
        "version": "2.0",
        "memory_count": len(memory),
        "known_faces": known_names,
        "uptime": datetime.now().isoformat()
    })


# ----------------------------------------
# STATUS ROUTE (live dashboard stats)
# ----------------------------------------
@app.route("/status", methods=["GET"])
def get_status():
    memory = load_memory()

    # Derive latest activity from memory
    recent = memory[-1] if memory else None
    activity = "Idle"
    location = "Unknown"
    if recent:
        objs = recent.get("What", [])
        who = recent.get("Who", "Unknown")
        where = recent.get("Where", "Room_1")
        location = where
        if objs:
            activity = f"Near {', '.join(objs[:2])}"
        elif who != "Unknown":
            activity = f"With {who}"

    return jsonify({
        "isOnline": True,
        "location": location,
        "activity": activity,
        "lastUpdate": recent["When"] if recent else None,
        "memoryCount": len(memory),
        "knownFaces": len(known_names),
    })


# ----------------------------------------
# GET ALL MEMORIES
# ----------------------------------------
@app.route("/memory", methods=["GET"])
def get_memories():
    memory = load_memory()
    # newest first, limit 100
    return jsonify(list(reversed(memory[-100:])))


# ----------------------------------------
# IMAGE UPLOAD ROUTE
# ----------------------------------------
@app.route("/upload", methods=["POST"])
def upload():
    try:
        data = request.json

        if not data:
            return jsonify({"error": "No JSON received"}), 400

        patient_id = data.get("patient_id", "P001")
        event_type = data.get("event_type", "manual")
        image_base64 = data.get("image")

        if not image_base64:
            return jsonify({"error": "No image received"}), 400

        # Decode image
        image_bytes = base64.b64decode(image_base64)
        image_array = np.frombuffer(image_bytes, dtype=np.uint8)
        image = cv2.imdecode(image_array, cv2.IMREAD_COLOR)

        filename = os.path.join(
            UPLOAD_FOLDER,
            f"event_{datetime.now().timestamp()}.jpg"
        )
        cv2.imwrite(filename, image)

        # Object Detection
        objects = detect_objects(filename)

        # Face Recognition
        person_name = recognize_face(filename)

        # Remove generic person label if face recognized
        if person_name != "Unknown" and "person" in objects:
            objects.remove("person")

        # Store Memory
        episode = create_episode(
            patient_id=patient_id,
            event_type=event_type,
            objects=objects,
            image_path=filename,
            person_name=person_name
        )

        return jsonify({
            "status": "success",
            "detected_objects": objects,
            "person": person_name,
            "episode": episode
        })

    except Exception as e:
        return jsonify({"error": str(e)}), 500


# ----------------------------------------
# SMART QUERY ROUTE
# ----------------------------------------
@app.route("/query", methods=["POST"])
def query():
    try:
        data = request.json

        if not data:
            return jsonify({"error": "No JSON received"}), 400

        object_name = data.get("object")
        person_name = data.get("person")

        if not object_name and not person_name:
            return jsonify({"error": "Provide object or person to query"}), 400

        result = query_memory(
            object_name=object_name,
            person_name=person_name
        )

        if result:
            response_text = generate_response(result)
            return jsonify({
                "status": "found",
                "response": response_text,
                "data": result
            })

        return jsonify({
            "status": "not_found",
            "response": "I could not find that in memory."
        })

    except Exception as e:
        return jsonify({"error": str(e)}), 500


# ----------------------------------------
# GET KNOWN FACES
# ----------------------------------------
@app.route("/faces", methods=["GET"])
def get_faces():
    faces = []
    if os.path.exists(KNOWN_FACES_DIR):
        for filename in os.listdir(KNOWN_FACES_DIR):
            if filename.lower().endswith((".jpg", ".jpeg", ".png")):
                name = os.path.splitext(filename)[0].split("_")[0]
                relationship = "Family"
                # Try to parse relationship from filename: name_relationship.jpg
                parts = os.path.splitext(filename)[0].split("_")
                if len(parts) >= 2:
                    relationship = parts[1].capitalize()

                faces.append({
                    "id": filename,
                    "name": name.upper(),
                    "relationship": relationship,
                    "filename": filename
                })

    return jsonify(faces)


# ----------------------------------------
# ADD FACE (register known person)
# ----------------------------------------
@app.route("/faces/add", methods=["POST"])
def add_face():
    try:
        data = request.json

        if not data:
            return jsonify({"error": "No JSON received"}), 400

        name = data.get("name", "").strip()
        relationship = data.get("relationship", "Family").strip()
        image_base64 = data.get("image")

        if not name:
            return jsonify({"error": "Name is required"}), 400

        if not image_base64:
            return jsonify({"error": "Image is required"}), 400

        # Save image
        image_bytes = base64.b64decode(image_base64)
        image_array = np.frombuffer(image_bytes, dtype=np.uint8)
        image = cv2.imdecode(image_array, cv2.IMREAD_COLOR)

        os.makedirs(KNOWN_FACES_DIR, exist_ok=True)
        safe_name = name.replace(" ", "_")
        safe_rel = relationship.replace(" ", "_")
        filename = f"{safe_name}_{safe_rel}.jpg"
        filepath = os.path.join(KNOWN_FACES_DIR, filename)
        cv2.imwrite(filepath, image)

        # Reload known faces
        from face_recognizer import load_known_faces
        load_known_faces()

        return jsonify({
            "status": "success",
            "message": f"{name} added successfully",
            "filename": filename
        })

    except Exception as e:
        return jsonify({"error": str(e)}), 500


# ----------------------------------------
# DELETE FACE
# ----------------------------------------
@app.route("/faces/<filename>", methods=["DELETE"])
def delete_face(filename):
    try:
        filepath = os.path.join(KNOWN_FACES_DIR, filename)
        if os.path.exists(filepath):
            os.remove(filepath)
            from face_recognizer import load_known_faces
            load_known_faces()
            return jsonify({"status": "success", "message": f"{filename} deleted"})
        return jsonify({"error": "File not found"}), 404
    except Exception as e:
        return jsonify({"error": str(e)}), 500


# ----------------------------------------
# ADD MANUAL MEMORY (from Add Memory screen)
# ----------------------------------------
@app.route("/memory/add", methods=["POST"])
def add_manual_memory():
    try:
        data = request.json
        if not data or "memory" not in data:
            return jsonify({"error": "No memory data provided"}), 400

        memory = load_memory()
        episode = data["memory"]

        # Validate required fields
        episode.setdefault("Who", "Unknown")
        episode.setdefault("What", [])
        episode.setdefault("When", datetime.now().isoformat())
        episode.setdefault("Where", "Manual Entry")
        episode.setdefault("EventType", "manual")
        episode.setdefault("Evidence", "manual")

        memory.append(episode)
        if len(memory) > 500:
            memory = memory[-500:]

        from episodic_memory import save_memory
        save_memory(memory)

        return jsonify({"status": "success", "episode": episode})
    except Exception as e:
        return jsonify({"error": str(e)}), 500


# ----------------------------------------
# CLEAR MEMORY
# ----------------------------------------
@app.route("/memory/clear", methods=["POST"])
def clear_memory():
    try:
        with open(MEMORY_FILE, "w") as f:
            json.dump([], f)
        return jsonify({"status": "success", "message": "Memory cleared"})
    except Exception as e:
        return jsonify({"error": str(e)}), 500


# ----------------------------------------
# RUN SERVER
# ----------------------------------------
if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)