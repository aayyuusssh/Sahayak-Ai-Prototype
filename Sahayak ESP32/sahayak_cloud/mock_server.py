"""
Sahayak Cloud - Development Mock Server
Runs without ML dependencies (ultralytics, face_recognition)
for frontend development and demo purposes.

The PRODUCTION server.py requires:
  - ultralytics (YOLOv8)
  - face_recognition
  - opencv-python

Run this for local dev: python3.12 mock_server.py
"""

from flask import Flask, request, jsonify
from flask_cors import CORS
from datetime import datetime
import json
import os
import random

app = Flask(__name__)
CORS(app, resources={r"/*": {"origins": "*"}})

BASE_DIR = os.path.dirname(__file__)
MEMORY_FILE = os.path.join(BASE_DIR, "memory_db.json")
KNOWN_FACES_DIR = os.path.join(BASE_DIR, "known_faces")
os.makedirs(KNOWN_FACES_DIR, exist_ok=True)

# ─── Mock data ───────────────────────────────────────────
MOCK_OBJECTS = ["bottle", "cell phone", "glasses", "remote", "keys", "wallet", "medicine", "water bottle"]
MOCK_PEOPLE = ["Rahul", "Priya", "Mishu", "Unknown"]

def load_memory():
    if not os.path.exists(MEMORY_FILE):
        return []
    try:
        with open(MEMORY_FILE, "r") as f:
            return json.load(f)
    except Exception:
        return []

def save_memory(memory):
    with open(MEMORY_FILE, "w") as f:
        json.dump(memory, f, indent=2)

def get_known_faces():
    """Return deduplicated list of known people.
    One person can have multiple training images (Tanish_1.jpeg, Tanish_2.jpeg...).
    We group by name and return only ONE card per unique person.
    """
    seen_names = set()
    faces = []
    if os.path.exists(KNOWN_FACES_DIR):
        for filename in sorted(os.listdir(KNOWN_FACES_DIR)):  # sorted so _1 comes first
            if filename.lower().endswith((".jpg", ".jpeg", ".png")):
                # Extract name: "Tanish_1" → "Tanish", "John_Son" → "John"
                base = os.path.splitext(filename)[0]  # e.g. "Tanish_1"
                parts = base.split("_")
                name = parts[0].upper()  # "TANISH"
                # Relationship: only if second part is not a number
                rel = "Family"
                if len(parts) >= 2 and not parts[1].isdigit():
                    rel = parts[1].capitalize()

                if name not in seen_names:
                    seen_names.add(name)
                    # Count training images for this person
                    count = sum(
                        1 for f in os.listdir(KNOWN_FACES_DIR)
                        if f.lower().endswith((".jpg", ".jpeg", ".png"))
                        and os.path.splitext(f)[0].split("_")[0].upper() == name
                    )
                    faces.append({
                        "id": name,
                        "name": name,
                        "relationship": rel,
                        "filename": filename,  # representative file
                        "trainingImages": count,
                        "lastSeen": "Recently"
                    })
    return faces

# ─── Routes ──────────────────────────────────────────────

@app.route("/", methods=["GET"])
def home():
    mem = load_memory()
    faces = get_known_faces()
    return jsonify({
        "status": "Sahayak Mock Server Running",
        "version": "2.0-dev",
        "memory_count": len(mem),
        "known_faces": [f["name"] for f in faces],
        "uptime": datetime.now().isoformat()
    })


@app.route("/status", methods=["GET"])
def get_status():
    mem = load_memory()
    faces = get_known_faces()
    recent = mem[-1] if mem else None
    location = recent["Where"] if recent else "Living Room"
    activity = "Reading newspaper"
    if recent:
        objs = recent.get("What", [])
        activity = f"Near {', '.join(objs[:2])}" if objs else "Idle"

    return jsonify({
        "isOnline": True,
        "location": location,
        "activity": activity,
        "lastUpdate": recent["When"] if recent else None,
        "memoryCount": len(mem),
        "knownFaces": len(faces),
    })


@app.route("/memory", methods=["GET"])
def get_memories():
    mem = load_memory()
    return jsonify(list(reversed(mem[-100:])))


@app.route("/memory/add", methods=["POST"])
def add_manual_memory():
    try:
        data = request.json
        if not data or "memory" not in data:
            return jsonify({"error": "No memory data provided"}), 400
        mem = load_memory()
        episode = data["memory"]
        episode.setdefault("Who", "Unknown")
        episode.setdefault("What", [])
        episode.setdefault("When", datetime.now().isoformat())
        episode.setdefault("Where", "Manual Entry")
        episode.setdefault("EventType", "manual")
        episode.setdefault("Evidence", "manual")
        mem.append(episode)
        save_memory(mem[-500:])
        return jsonify({"status": "success", "episode": episode})
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/memory/clear", methods=["POST"])
def clear_memory():
    save_memory([])
    return jsonify({"status": "success", "message": "Memory cleared"})


@app.route("/upload", methods=["POST"])
def upload():
    """Mock upload: simulate YOLO + face recognition without actual models."""
    try:
        data = request.json
        if not data or not data.get("image"):
            return jsonify({"error": "No image received"}), 400

        # Simulate detection (random subset for demo)
        num_objects = random.randint(1, 3)
        detected = random.sample(MOCK_OBJECTS, min(num_objects, len(MOCK_OBJECTS)))
        person = random.choice(MOCK_PEOPLE)

        episode = {
            "Who": person,
            "What": detected,
            "When": datetime.now().isoformat(),
            "Where": "Room_1",
            "EventType": data.get("event_type", "live_capture"),
            "Evidence": "mock_frame"
        }
        mem = load_memory()
        mem.append(episode)
        save_memory(mem[-500:])

        return jsonify({
            "status": "success",
            "detected_objects": detected,
            "person": person,
            "episode": episode
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/query", methods=["POST"])
def query():
    try:
        data = request.json
        obj = data.get("object", "").lower().strip() if data else ""
        person_q = data.get("person", "").lower().strip() if data else ""

        if not obj and not person_q:
            return jsonify({"error": "Provide object or person"}), 400

        mem = load_memory()
        for ep in reversed(mem):
            objs_lower = [o.lower() for o in ep.get("What", [])]
            who_lower = ep.get("Who", "").lower()
            if obj and any(obj in o or o in obj for o in objs_lower):
                return jsonify({
                    "status": "found",
                    "response": f"I last saw your {', '.join(ep['What'])} in {ep['Where']}.",
                    "data": ep
                })
            if person_q and person_q in who_lower:
                return jsonify({
                    "status": "found",
                    "response": f"{ep['Who']} was last seen in {ep['Where']}.",
                    "data": ep
                })

        return jsonify({"status": "not_found", "response": "I could not find that in memory."})
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/faces", methods=["GET"])
def get_faces():
    return jsonify(get_known_faces())


@app.route("/faces/add", methods=["POST"])
def add_face():
    try:
        data = request.json
        name = data.get("name", "").strip() if data else ""
        relationship = data.get("relationship", "Family").strip()
        image_b64 = data.get("image", "")

        if not name:
            return jsonify({"error": "Name required"}), 400

        # Save a small placeholder file (no actual face recognition)
        import base64
        os.makedirs(KNOWN_FACES_DIR, exist_ok=True)
        safe_name = name.replace(" ", "_")
        safe_rel = relationship.replace(" ", "_")
        filename = f"{safe_name}_{safe_rel}.jpg"
        filepath = os.path.join(KNOWN_FACES_DIR, filename)

        if image_b64:
            try:
                img_bytes = base64.b64decode(image_b64)
                with open(filepath, "wb") as f:
                    f.write(img_bytes)
            except Exception:
                # Write placeholder
                with open(filepath, "wb") as f:
                    f.write(b"placeholder")

        return jsonify({"status": "success", "message": f"{name} added", "filename": filename})
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/faces/<person_id>", methods=["DELETE"])
def delete_face(person_id):
    """Delete all training images for a person (person_id is the UPPERCASE name)."""
    deleted = []
    if os.path.exists(KNOWN_FACES_DIR):
        for filename in os.listdir(KNOWN_FACES_DIR):
            if filename.lower().endswith((".jpg", ".jpeg", ".png")):
                base_name = os.path.splitext(filename)[0].split("_")[0].upper()
                if base_name == person_id.upper():
                    os.remove(os.path.join(KNOWN_FACES_DIR, filename))
                    deleted.append(filename)
    if deleted:
        return jsonify({"status": "success", "message": f"{person_id} removed ({len(deleted)} images)"})
    return jsonify({"error": "Person not found"}), 404


# ─── Chatbot Route ────────────────────────────────────────
@app.route("/chat", methods=["POST"])
def chat():
    """Conversational AI chatbot backed by episodic memory.
    Accepts: { message: string }
    Returns: { reply: string, data?: episode }
    """
    try:
        data = request.json
        msg = (data.get("message", "") if data else "").strip().lower()

        if not msg:
            return jsonify({"reply": "I didn't catch that. Please ask me something!"})

        mem = load_memory()
        faces = get_known_faces()

        # ── Greeting ──────────────────────────────────────
        if any(w in msg for w in ["hello", "hi", "hey", "namaste"]):
            return jsonify({"reply": "Namaste! 🙏 I'm Sahayak, your memory assistant. You can ask me things like 'Where are my glasses?', 'Who was here today?', or 'Did I take medicine?'"})

        # ── Help ──────────────────────────────────────────
        if any(w in msg for w in ["help", "what can you do", "commands"]):
            return jsonify({"reply": "I can help you with:\n• 'Where is my [object]?' — I'll check my memory\n• 'Who was here?' — I'll tell you about recent visitors\n• 'What did I do today?' — I'll summarize today's activity\n• 'How many memories do you have?' — I'll tell you stats\n• 'Who are the known faces?' — I'll list registered people"})

        # ── Memory count / stats ───────────────────────────
        if any(w in msg for w in ["how many", "count", "stats", "total"]):
            return jsonify({"reply": f"I have {len(mem)} memories stored and know {len(faces)} {'person' if len(faces)==1 else 'people'} by face."})

        # ── Known faces list ───────────────────────────────
        if any(w in msg for w in ["who do you know", "known faces", "registered", "who are they"]):
            if not faces:
                return jsonify({"reply": "No faces have been registered yet. Use the Faces screen to add people."})
            names = ", ".join(f["name"].title() for f in faces)
            return jsonify({"reply": f"I know these people: {names}."})

        # ── Today's activity summary ───────────────────────
        if any(w in msg for w in ["today", "summary", "what happened", "what did i do"]):
            today = datetime.now().date().isoformat()
            today_mem = [m for m in mem if m.get("When", "").startswith(today)]
            if not today_mem:
                return jsonify({"reply": "I don't have any memories from today yet. Try scanning with the camera!"})
            objs = list({o for m in today_mem for o in m.get("What", [])})
            people = list({m["Who"] for m in today_mem if m.get("Who") != "Unknown"})
            parts = []
            if objs:
                parts.append(f"I saw {', '.join(objs[:4])}")
            if people:
                parts.append(f"{', '.join(people)} {'was' if len(people)==1 else 'were'} around")
            summary = ". ".join(parts) if parts else "Things looked quiet today."
            return jsonify({"reply": f"Today I recorded {len(today_mem)} events. {summary}."})

        # ── Who was here / recent visitor ──────────────────
        if any(w in msg for w in ["who was here", "who came", "recent visitor", "who visited", "anyone"]):
            visitors = [m for m in reversed(mem) if m.get("Who", "Unknown") != "Unknown"]
            if not visitors:
                return jsonify({"reply": "I haven't seen any known visitors recently."})
            last = visitors[0]
            when = last["When"][:16].replace("T", " at ")
            return jsonify({"reply": f"{last['Who']} was last seen in {last['Where']} at {when}.", "data": last})

        # ── Medicine check ─────────────────────────────────
        if any(w in msg for w in ["medicine", "tablet", "pill", "medication", "dose"]):
            for ep in reversed(mem):
                objs_lower = [o.lower() for o in ep.get("What", [])]
                if any("medicine" in o or "pill" in o or "tablet" in o or "med" in o for o in objs_lower):
                    when = ep["When"][:16].replace("T", " at ")
                    return jsonify({"reply": f"Yes! I saw medicine in {ep['Where']} at {when}.", "data": ep})
            return jsonify({"reply": "I haven't seen medicine in my recent memories. Please check manually and stay safe! 💊"})

        # ── Generic object search (Where is my X?) ─────────
        object_keywords = [
            "where", "find", "locate", "seen", "last saw", "put", "left", "placed"
        ]
        if any(w in msg for w in object_keywords):
            # Extract the object name (simple approach: look for nouns after keywords)
            for ep in reversed(mem):
                objs_lower = [o.lower() for o in ep.get("What", [])]
                for obj in objs_lower:
                    if obj in msg or any(word in msg for word in obj.split()):
                        when = ep["When"][:16].replace("T", " at ")
                        return jsonify({
                            "reply": f"I last saw your {obj} in {ep['Where']} at {when}.",
                            "data": ep
                        })
            # No match found — try a broader scan
            if mem:
                last = mem[-1]
                when = last["When"][:16].replace("T", " at ")
                objs = last.get("What", [])
                if objs:
                    return jsonify({"reply": f"I'm not sure about that item, but recently I saw {', '.join(objs)} in {last['Where']} at {when}."})
            return jsonify({"reply": "I couldn't find that in my memory. Try scanning with the camera!"})

        # ── Last memory ────────────────────────────────────
        if any(w in msg for w in ["last", "recent", "latest", "just now"]):
            if mem:
                last = mem[-1]
                when = last["When"][:16].replace("T", " at ")
                objs = last.get("What", [])
                desc = f"saw {', '.join(objs)}" if objs else f"noted {last.get('Who', 'someone')}"
                return jsonify({"reply": f"My most recent memory: I {desc} in {last['Where']} at {when}.", "data": last})
            return jsonify({"reply": "No memories yet. Start scanning with the camera!"})

        # ── Fallback ───────────────────────────────────────
        return jsonify({"reply": f"I'm not sure how to answer that. Try asking 'Where are my glasses?' or 'What did I do today?'"})

    except Exception as e:
        return jsonify({"reply": f"Sorry, something went wrong: {str(e)}"}), 500


# ─── Seed demo memories if empty ────────────────────────
def seed_demo_memories():
    mem = load_memory()
    if len(mem) == 0:
        demo = [
            {"Who": "Mishu", "What": ["house keys"], "When": (datetime.now().replace(hour=10, minute=15)).isoformat(), "Where": "Dining Table", "EventType": "auto", "Evidence": "mock"},
            {"Who": "Unknown", "What": ["reading glasses"], "When": (datetime.now().replace(hour=9, minute=30)).isoformat(), "Where": "Bedroom Nightstand", "EventType": "auto", "Evidence": "mock"},
            {"Who": "Rahul", "What": ["wallet", "cell phone"], "When": (datetime.now().replace(hour=8, minute=45)).isoformat(), "Where": "Living Room Sofa", "EventType": "auto", "Evidence": "mock"},
            {"Who": "Unknown", "What": ["medicine box"], "When": (datetime.now().replace(hour=7, minute=0)).isoformat(), "Where": "Kitchen Counter", "EventType": "auto", "Evidence": "mock"},
            {"Who": "Priya", "What": ["bottle"], "When": (datetime.now().replace(hour=6, minute=30)).isoformat(), "Where": "Study Desk", "EventType": "auto", "Evidence": "mock"},
        ]
        save_memory(demo)
        print("✅ Seeded 5 demo memories")

if __name__ == "__main__":
    seed_demo_memories()
    print("\n🚀 Sahayak Mock Server starting on http://0.0.0.0:5000")
    print("   This is a DEV server — no ML models loaded")
    print("   For production, run server.py on the Raspberry Pi / edge device\n")
    app.run(host="0.0.0.0", port=5000, debug=True)
