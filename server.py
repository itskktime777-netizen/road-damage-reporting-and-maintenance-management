#!/usr/bin/env python3
"""
Smart Road Care – Zero-Dependency SQLite Backend Server
Serves the frontend static files and provides a complete REST API backed by
SQLite (`smart_road_care.db`) with real image uploads saved to `uploads/`.

Usage:
    python3 server.py [--port 8080]
"""

import argparse
import base64
import hashlib
import hmac
import json
import mimetypes
import os
import re
import secrets
import sqlite3
from datetime import date, datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlparse

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "smart_road_care.db"
UPLOAD_DIR = BASE_DIR / "uploads"
MAX_UPLOAD_BYTES = 6 * 1024 * 1024

ALLOWED_IMAGE_EXT = {
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}

ALLOWED_STATUSES = [
    "Submitted",
    "Under Review",
    "Assigned to Maintenance Team",
    "Repair in Progress",
    "Completed",
]


def hash_password(password: str, salt: str | None = None) -> str:
    salt = salt or secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100_000)
    return f"{salt}${digest.hex()}"


def verify_password(password: str, stored: str) -> bool:
    if "$" not in stored:
        return False
    salt, expected = stored.split("$", 1)
    candidate = hash_password(password, salt).split("$", 1)[1]
    return hmac.compare_digest(candidate, expected)


def get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db() -> None:
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    with get_conn() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                email TEXT UNIQUE NOT NULL,
                mobile TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'citizen',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS teams (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                lead TEXT NOT NULL,
                phone TEXT NOT NULL,
                zone TEXT NOT NULL,
                specialty TEXT NOT NULL,
                capacity INTEGER NOT NULL DEFAULT 5
            );

            CREATE TABLE IF NOT EXISTS complaints (
                id TEXT PRIMARY KEY,
                user_name TEXT NOT NULL,
                mobile TEXT NOT NULL,
                email TEXT DEFAULT '',
                location TEXT NOT NULL,
                city TEXT NOT NULL,
                area TEXT NOT NULL,
                damage_type TEXT NOT NULL,
                severity TEXT NOT NULL DEFAULT 'Medium',
                description TEXT NOT NULL,
                lat REAL NOT NULL,
                lng REAL NOT NULL,
                photo_path TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'Submitted',
                assigned_team_id TEXT DEFAULT '',
                progress INTEGER NOT NULL DEFAULT 0,
                target_date TEXT DEFAULT '',
                completion_date TEXT DEFAULT '',
                notes TEXT DEFAULT '',
                created_at TEXT NOT NULL,
                FOREIGN KEY (assigned_team_id) REFERENCES teams(id) ON DELETE SET NULL
            );

            CREATE TABLE IF NOT EXISTS complaint_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                complaint_id TEXT NOT NULL,
                status TEXT NOT NULL,
                event_date TEXT NOT NULL,
                note TEXT NOT NULL,
                FOREIGN KEY (complaint_id) REFERENCES complaints(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS feedback (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                email TEXT NOT NULL,
                category TEXT NOT NULL,
                rating INTEGER NOT NULL,
                message TEXT NOT NULL,
                created_at TEXT NOT NULL
            );
            """
        )

        # Seed teams if empty
        if conn.execute("SELECT COUNT(*) FROM teams").fetchone()[0] == 0:
            teams = [
                ("team-alpha", "Team Alpha – Rapid Pothole Squad", "Rajesh Kumar", "+91 98450 11201", "Central & East Zone", "Cold/Hot Mix Asphalt Patching", 5),
                ("team-beta", "Team Beta – Surface Resurfacing Unit", "Priya Nair", "+91 98450 22304", "East & West Zone", "Crack Sealing & Micro-Surfacing", 5),
                ("team-gamma", "Team Gamma – Drainage & Storm Water", "Suresh Gowda", "+91 98450 33409", "South-East & ORR Zone", "Desilting & Waterlogging Mitigation", 4),
                ("team-delta", "Team Delta – Heavy Road Works", "Anil Deshmukh", "+91 98450 44512", "South & Electronic City", "Curb, Concrete & Edge Restoration", 4),
            ]
            conn.executemany("INSERT INTO teams VALUES (?,?,?,?,?,?,?)", teams)

        # Seed demo users if empty
        if conn.execute("SELECT COUNT(*) FROM users").fetchone()[0] == 0:
            now = datetime.now(timezone.utc).isoformat()
            conn.executemany(
                "INSERT INTO users (id, name, email, mobile, password_hash, role, created_at) VALUES (?,?,?,?,?,?,?)",
                [
                    ("usr-citizen", "Aarav Sharma", "citizen@smartroadcare.in", "9876543210", hash_password("password123"), "citizen", now),
                    ("usr-admin", "Dr. Kavya Rao (Admin)", "admin@smartroadcare.gov.in", "9999988888", hash_password("admin123"), "admin", now),
                ],
            )

        # Seed sample complaints if empty
        if conn.execute("SELECT COUNT(*) FROM complaints").fetchone()[0] == 0:
            sample_complaints = [
                ("SRC-2026-1001", "Rohan Mehta", "9845123401", "rohan.mehta@example.com", "MG Road near Trinity Metro Pillar 42", "Bengaluru", "MG Road", "Pothole", "Critical", "Deep 1.5 ft pothole in the middle lane causing sudden braking by two-wheelers and peak-hour congestion.", 12.9732, 77.6170, "assets/pothole.jpg", "Repair in Progress", "team-alpha", 70, "2026-12-27", "", "Asphalt milled and base gravel compacted; final hot-mix laying scheduled tonight.", "2026-12-21T09:15:00Z", [
                    ("Submitted", "2026-12-21", "Complaint registered by citizen with photo evidence."),
                    ("Under Review", "2026-12-22", "Field engineer verified critical depth hazard."),
                    ("Assigned to Maintenance Team", "2026-12-23", "Assigned to Team Alpha – Rapid Pothole Squad."),
                    ("Repair in Progress", "2026-12-25", "Sub-base filling complete (70%). Final resurfacing pending."),
                ]),
                ("SRC-2026-1002", "Divya Krishnan", "9880234512", "divya.k@example.com", "Silk Board Junction Service Road", "Bengaluru", "Silk Board", "Waterlogging", "High", "Blocked storm drain causing knee-deep water accumulation after moderate rain, slowing bus and office commuter traffic.", 12.9177, 77.6238, "assets/waterlogging.jpg", "Under Review", "", 10, "2026-12-30", "", "Inspection drone & drain team assessment requested.", "2026-12-23T14:40:00Z", [
                    ("Submitted", "2026-12-23", "Complaint submitted with intersection waterlogging photo."),
                    ("Under Review", "2026-12-24", "Storm-water engineering desk reviewing drain layout."),
                ]),
                ("SRC-2026-1003", "Karthik Reddy", "9741345623", "karthik.r@example.com", "100 Feet Road near 12th Main Signal", "Bengaluru", "Indiranagar", "Road Crack", "Medium", "Extensive alligator cracking stretching about 12 meters across the northbound lane risking rapid pothole formation.", 12.9719, 77.6412, "assets/road_crack.jpg", "Assigned to Maintenance Team", "team-beta", 25, "2026-12-29", "", "Bitumen sealing material loaded; crew scheduled for early morning lane closure.", "2026-12-22T11:20:00Z", [
                    ("Submitted", "2026-12-22", "Citizen uploaded surface crack photographs."),
                    ("Under Review", "2026-12-23", "Categorized for preventive crack-sealing batch."),
                    ("Assigned to Maintenance Team", "2026-12-24", "Assigned to Team Beta – Surface Resurfacing Unit."),
                ]),
                ("SRC-2026-1004", "Meera Iyer", "9900456734", "meera.iyer@example.com", "80 Feet Road near Sony World Signal", "Bengaluru", "Koramangala", "Broken Road", "High", "Broken tarmac and crumbling curb edge right next to the storm grate; loose stones scattering onto the turning lane.", 12.9369, 77.6269, "assets/broken_road.jpg", "Submitted", "", 0, "", "", "", "2026-12-25T16:10:00Z", [
                    ("Submitted", "2026-12-25", "New report received via Smart Road Care portal."),
                ]),
                ("SRC-2026-1005", "Siddharth Rao", "9845567845", "siddharth.rao@example.com", "Whitefield Main Road near ITPL Gate 2", "Bengaluru", "Whitefield", "Pothole", "High", "Cluster of potholes outside the tech park bus bay repaired and re-laid with dense bituminous macadam.", 12.9850, 77.7366, "assets/repaired_road.jpg", "Completed", "team-alpha", 100, "2026-12-18", "2026-12-18", "Full lane patched, rolled, and white markings restored. Quality check passed.", "2026-12-12T08:30:00Z", [
                    ("Submitted", "2026-12-12", "Reported by daily commuter."),
                    ("Under Review", "2026-12-13", "Verified high traffic priority."),
                    ("Assigned to Maintenance Team", "2026-12-14", "Dispatched Team Alpha."),
                    ("Repair in Progress", "2026-12-16", "Excavation and asphalt laying underway."),
                    ("Completed", "2026-12-18", "Repair verified complete and road reopened smoothly."),
                ]),
                ("SRC-2026-1006", "Neha Verma", "9611678956", "neha.verma@example.com", "Outer Ring Road Bellandur Underpass", "Bengaluru", "Bellandur", "Waterlogging", "Critical", "Drainage inlet choked with silt and plastic debris causing standing water across two lanes of the service road.", 12.9279, 77.6762, "assets/waterlogging.jpg", "Repair in Progress", "team-gamma", 55, "2026-12-28", "", "Jetting machine cleared 60% of inlet line; grate replacement pending.", "2026-12-20T18:05:00Z", [
                    ("Submitted", "2026-12-20", "Waterlogging flagged during evening commute."),
                    ("Under Review", "2026-12-21", "Escalated to drainage squad."),
                    ("Assigned to Maintenance Team", "2026-12-22", "Assigned to Team Gamma."),
                    ("Repair in Progress", "2026-12-24", "De-silting and suction pumping in progress."),
                ]),
                ("SRC-2026-1007", "Vikram Joshi", "9945789067", "vikram.joshi@example.com", "4th Block Market Approach Road", "Bengaluru", "Jayanagar", "Broken Road", "Medium", "Damaged roadside curb and eroded asphalt edge near the pedestrian crossing restored cleanly.", 12.9250, 77.5838, "assets/repaired_road.jpg", "Completed", "team-delta", 100, "2026-12-20", "2026-12-20", "Replaced broken kerbstone slabs and leveled shoulder tarmac.", "2026-12-10T10:15:00Z", [
                    ("Submitted", "2026-12-10", "Report logged by local resident association."),
                    ("Under Review", "2026-12-11", "Approved for concrete edge repair."),
                    ("Assigned to Maintenance Team", "2026-12-13", "Assigned to Team Delta."),
                    ("Repair in Progress", "2026-12-17", "Concrete curing completed."),
                    ("Completed", "2026-12-20", "Asphalt edge sealed and inspected."),
                ]),
                ("SRC-2026-1008", "Arjun Menon", "9886890178", "arjun.menon@example.com", "Hebbal Flyover Southbound Ramp", "Bengaluru", "Hebbal", "Pothole", "High", "Wide pothole forming near the expansion joint on the flyover entry ramp affecting airport buses and cabs.", 13.0358, 77.5970, "assets/pothole.jpg", "Submitted", "", 0, "", "", "", "2026-12-25T07:50:00Z", [
                    ("Submitted", "2026-12-25", "Citizen submitted urgent GPS-tagged report."),
                ]),
                ("SRC-2026-1009", "Kavita Rao", "9739901289", "kavita.rao@example.com", "Dr Rajkumar Road near Navrang Theatre", "Bengaluru", "Rajajinagar", "Road Crack", "Medium", "Longitudinal fatigue cracks sealed and resurfaced across a 40-meter arterial stretch.", 12.9982, 77.5530, "assets/repaired_road.jpg", "Completed", "team-beta", 100, "2026-12-15", "2026-12-15", "Crack sealing and topcoat rolling finished ahead of schedule.", "2026-12-06T12:00:00Z", [
                    ("Submitted", "2026-12-06", "Reported during routine citizen drive."),
                    ("Under Review", "2026-12-08", "Scheduled into West Zone batch."),
                    ("Assigned to Maintenance Team", "2026-12-10", "Team Beta mobilized."),
                    ("Repair in Progress", "2026-12-13", "Surface milling and sealing completed."),
                    ("Completed", "2026-12-15", "Final QA sign-off completed."),
                ]),
                ("SRC-2026-1010", "Deepak Sharma", "9844012390", "deepak.s@example.com", "Electronic City Phase 1 Main Approach", "Bengaluru", "Electronic City", "Pothole", "High", "Series of two potholes right before the campus junction forcing sudden lane changes during shift hours.", 12.8452, 77.6602, "assets/pothole.jpg", "Assigned to Maintenance Team", "team-delta", 15, "2026-12-31", "", "Traffic police clearance requested for night patch work.", "2026-12-23T19:20:00Z", [
                    ("Submitted", "2026-12-23", "Submitted with mobile photo."),
                    ("Under Review", "2026-12-24", "Validated by South Zone inspector."),
                    ("Assigned to Maintenance Team", "2026-12-25", "Assigned to Team Delta – Heavy Road Works."),
                ]),
                ("SRC-2026-1011", "Sneha Kulkarni", "9980123499", "sneha.k@example.com", "8th Cross Bus Bay near Sampige Road", "Bengaluru", "Malleswaram", "Other", "Low", "Partially broken concrete drainage edge and chipped speed-breaker markings near pedestrian crossing.", 13.0031, 77.5712, "assets/broken_road.jpg", "Under Review", "", 10, "2027-01-02", "", "Included in upcoming pedestrian safety audit.", "2026-12-24T13:10:00Z", [
                    ("Submitted", "2026-12-24", "Reported under Other road hazard category."),
                    ("Under Review", "2026-12-25", "Area engineer inspecting speed-breaker geometry."),
                ]),
                ("SRC-2026-1012", "Ananya Bhat", "9845998877", "ananya.bhat@example.com", "27th Main Road Sector 1", "Bengaluru", "HSR Layout", "Road Crack", "Medium", "Surface cracks near BDA complex successfully filled and leveled with polymer-modified bitumen.", 12.9121, 77.6446, "assets/repaired_road.jpg", "Completed", "team-gamma", 100, "2026-12-22", "2026-12-22", "Resurfaced cleanly and cleared drain openings alongside the curb.", "2026-12-14T15:30:00Z", [
                    ("Submitted", "2026-12-14", "Photo uploaded by citizen."),
                    ("Under Review", "2026-12-15", "Confirmed medium priority crack sealing."),
                    ("Assigned to Maintenance Team", "2026-12-17", "Assigned to Team Gamma."),
                    ("Repair in Progress", "2026-12-19", "Cleaning and crack filling started."),
                    ("Completed", "2026-12-22", "Completed and verified by ward supervisor."),
                ]),
            ]
            for row in sample_complaints:
                history = row[-1]
                data = list(row[:-1])
                if not data[14]:
                    data[14] = None
                conn.execute(
                    """INSERT INTO complaints
                       (id, user_name, mobile, email, location, city, area, damage_type, severity,
                        description, lat, lng, photo_path, status, assigned_team_id, progress,
                        target_date, completion_date, notes, created_at)
                       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                    tuple(data),
                )
                for st, ev_date, note in history:
                    conn.execute(
                        "INSERT INTO complaint_history (complaint_id, status, event_date, note) VALUES (?,?,?,?)",
                        (data[0], st, ev_date, note),
                    )

        # Seed feedback if empty
        if conn.execute("SELECT COUNT(*) FROM feedback").fetchone()[0] == 0:
            conn.executemany(
                "INSERT INTO feedback (id, name, email, category, rating, message, created_at) VALUES (?,?,?,?,?,?,?)",
                [
                    ("FB-101", "Siddharth Rao", "siddharth.rao@example.com", "Appreciation", 5, "The pothole outside ITPL Gate 2 was patched within a week of my report. Tracking every stage online made a huge difference.", "2026-12-19"),
                    ("FB-102", "Ananya Bhat", "ananya.bhat@example.com", "Portal Suggestion", 4, "Very clean mobile interface and accurate GPS pin picker. SMS notifications on status changes would be a great future addition.", "2026-12-23"),
                ],
            )
        conn.commit()


def serialize_complaint(conn: sqlite3.Connection, row: sqlite3.Row) -> dict:
    hist_rows = conn.execute(
        "SELECT status, event_date, note FROM complaint_history WHERE complaint_id = ? ORDER BY id ASC",
        (row["id"],),
    ).fetchall()
    return {
        "id": row["id"],
        "userName": row["user_name"],
        "mobile": row["mobile"],
        "email": row["email"],
        "location": row["location"],
        "city": row["city"],
        "area": row["area"],
        "type": row["damage_type"],
        "severity": row["severity"],
        "description": row["description"],
        "lat": row["lat"],
        "lng": row["lng"],
        "photo": row["photo_path"],
        "status": row["status"],
        "assignedTeamId": row["assigned_team_id"] or "",
        "progress": row["progress"],
        "targetDate": row["target_date"] or "",
        "completionDate": row["completion_date"] or "",
        "notes": row["notes"] or "",
        "createdAt": row["created_at"],
        "history": [{"status": h["status"], "date": h["event_date"], "note": h["note"]} for h in hist_rows],
    }


def save_data_url_image(complaint_id: str, photo_value: str) -> str:
    if not photo_value.startswith("data:image/"):
        return photo_value if photo_value.startswith(("assets/", "uploads/")) else "assets/pothole.jpg"
    match = re.match(r"^data:(image/[a-zA-Z0-9.+-]+);base64,(.+)$", photo_value, re.DOTALL)
    if not match:
        raise ValueError("Invalid image data URI")
    mime, b64_data = match.group(1).lower(), match.group(2)
    ext = ALLOWED_IMAGE_EXT.get(mime)
    if not ext:
        raise ValueError("Unsupported image format")
    raw = base64.b64decode(b64_data)
    if len(raw) > MAX_UPLOAD_BYTES:
        raise ValueError("Image exceeds 6 MB limit")
    safe_id = re.sub(r"[^A-Za-z0-9_-]", "", complaint_id)
    filename = f"{safe_id}_{secrets.token_hex(4)}{ext}"
    dest = (UPLOAD_DIR / filename).resolve()
    if UPLOAD_DIR.resolve() not in dest.parents:
        raise ValueError("Invalid upload path")
    dest.write_bytes(raw)
    return f"uploads/{filename}"


def next_complaint_id(conn: sqlite3.Connection) -> str:
    rows = conn.execute("SELECT id FROM complaints").fetchall()
    max_num = 1012
    for r in rows:
        m = re.search(r"(\d+)$", r["id"])
        if m:
            max_num = max(max_num, int(m.group(1)))
    return f"SRC-2026-{max_num + 1}"


class SmartRoadCareHandler(BaseHTTPRequestHandler):
    def log_message(self, fmt: str, *args) -> None:
        print(f"[SmartRoadCare] {self.address_string()} - {fmt % args}")

    def send_json(self, code: int, payload: dict) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def read_json(self) -> dict:
        length = int(self.headers.get("Content-Length", "0"))
        if length > 10 * 1024 * 1024:
            raise ValueError("Request body too large")
        raw = self.rfile.read(length) if length else b"{}"
        return json.loads(raw.decode("utf-8"))

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        path = unquote(parsed.path)

        if path == "/api/health":
            return self.send_json(200, {"status": "ok", "database": "sqlite3"})

        if path == "/api/bootstrap":
            with get_conn() as conn:
                complaints = [
                    serialize_complaint(conn, r)
                    for r in conn.execute("SELECT * FROM complaints ORDER BY created_at DESC").fetchall()
                ]
                teams = [dict(r) for r in conn.execute("SELECT * FROM teams ORDER BY id ASC").fetchall()]
                feedback = [
                    {
                        "id": r["id"],
                        "name": r["name"],
                        "email": r["email"],
                        "category": r["category"],
                        "rating": r["rating"],
                        "message": r["message"],
                        "createdAt": r["created_at"],
                    }
                    for r in conn.execute("SELECT * FROM feedback ORDER BY rowid DESC").fetchall()
                ]
            return self.send_json(200, {"complaints": complaints, "teams": teams, "feedback": feedback})

        if path == "/api/complaints":
            with get_conn() as conn:
                complaints = [
                    serialize_complaint(conn, r)
                    for r in conn.execute("SELECT * FROM complaints ORDER BY created_at DESC").fetchall()
                ]
            return self.send_json(200, {"complaints": complaints})

        if path.startswith("/api/complaints/"):
            cid = path.split("/api/complaints/", 1)[1].strip()
            with get_conn() as conn:
                row = conn.execute("SELECT * FROM complaints WHERE UPPER(id) = UPPER(?)", (cid,)).fetchone()
                if not row:
                    return self.send_json(404, {"error": "Complaint not found"})
                return self.send_json(200, {"complaint": serialize_complaint(conn, row)})

        if path == "/api/stats":
            with get_conn() as conn:
                total = conn.execute("SELECT COUNT(*) FROM complaints").fetchone()[0]
                completed = conn.execute("SELECT COUNT(*) FROM complaints WHERE status='Completed'").fetchone()[0]
            return self.send_json(200, {"total": total, "pending": total - completed, "completed": completed})

        if path == "/api/feedback":
            with get_conn() as conn:
                rows = conn.execute("SELECT * FROM feedback ORDER BY rowid DESC").fetchall()
                items = [
                    {
                        "id": r["id"], "name": r["name"], "email": r["email"],
                        "category": r["category"], "rating": r["rating"],
                        "message": r["message"], "createdAt": r["created_at"],
                    }
                    for r in rows
                ]
            return self.send_json(200, {"feedback": items})

        # Static file serving (with path traversal prevention)
        rel = "index.html" if path in ("/", "") else path.lstrip("/")
        file_path = (BASE_DIR / rel).resolve()
        if BASE_DIR.resolve() not in file_path.parents and file_path != BASE_DIR.resolve():
            return self.send_json(403, {"error": "Forbidden"})
        if not file_path.is_file() or file_path.suffix in (".py", ".db", ".sqlite", ".sqlite3"):
            return self.send_json(404, {"error": "Not found"})
        mime, _ = mimetypes.guess_type(str(file_path))
        data = file_path.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", mime or "application/octet-stream")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self) -> None:
        path = unquote(urlparse(self.path).path)
        try:
            body = self.read_json()
        except Exception as exc:
            return self.send_json(400, {"error": f"Invalid JSON: {exc}"})

        if path == "/api/complaints":
            required = ("userName", "mobile", "location", "city", "area", "type", "description")
            if any(not str(body.get(k, "")).strip() for k in required):
                return self.send_json(400, {"error": "Missing required complaint fields"})
            with get_conn() as conn:
                cid = str(body.get("id") or "").strip() or next_complaint_id(conn)
                if conn.execute("SELECT 1 FROM complaints WHERE id = ?", (cid,)).fetchone():
                    cid = next_complaint_id(conn)
                try:
                    photo_path = save_data_url_image(cid, str(body.get("photo", "")))
                except ValueError as exc:
                    return self.send_json(400, {"error": str(exc)})
                now_iso = datetime.now(timezone.utc).isoformat()
                today = date.today().isoformat()
                conn.execute(
                    """INSERT INTO complaints
                       (id, user_name, mobile, email, location, city, area, damage_type, severity,
                        description, lat, lng, photo_path, status, assigned_team_id, progress,
                        target_date, completion_date, notes, created_at)
                       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                    (
                        cid, body["userName"].strip(), body["mobile"].strip(), str(body.get("email", "")).strip(),
                        body["location"].strip(), body["city"].strip(), body["area"].strip(),
                        body["type"].strip(), str(body.get("severity", "Medium")),
                        body["description"].strip(), float(body.get("lat", 12.9716)), float(body.get("lng", 77.5946)),
                        photo_path, "Submitted", None, 0, "", "", "", now_iso,
                    ),
                )
                conn.execute(
                    "INSERT INTO complaint_history (complaint_id, status, event_date, note) VALUES (?,?,?,?)",
                    (cid, "Submitted", today, f"Complaint reported by {body['userName'].strip()} with photo proof."),
                )
                conn.commit()
                row = conn.execute("SELECT * FROM complaints WHERE id = ?", (cid,)).fetchone()
                return self.send_json(201, {"complaint": serialize_complaint(conn, row)})

        if path == "/api/feedback":
            if not body.get("name") or not body.get("email") or not body.get("message"):
                return self.send_json(400, {"error": "Name, email, and message are required"})
            with get_conn() as conn:
                fid = f"FB-{secrets.token_hex(3).upper()}"
                conn.execute(
                    "INSERT INTO feedback (id, name, email, category, rating, message, created_at) VALUES (?,?,?,?,?,?,?)",
                    (
                        fid, body["name"].strip(), body["email"].strip(),
                        str(body.get("category", "General Feedback")),
                        max(1, min(5, int(body.get("rating", 5)))),
                        body["message"].strip(), date.today().isoformat(),
                    ),
                )
                conn.commit()
            return self.send_json(201, {"id": fid, "status": "saved"})

        if path == "/api/auth/register":
            name = str(body.get("name", "")).strip()
            email = str(body.get("email", "")).strip().lower()
            mobile = str(body.get("mobile", "")).strip()
            password = str(body.get("password", ""))
            role = "admin" if body.get("role") == "admin" else "citizen"
            if len(name) < 2 or "@" not in email or not re.fullmatch(r"\d{10}", mobile) or len(password) < 6:
                return self.send_json(400, {"error": "Provide valid name, email, 10-digit mobile, and password (6+ chars)."})
            with get_conn() as conn:
                if conn.execute("SELECT 1 FROM users WHERE email=? OR mobile=?", (email, mobile)).fetchone():
                    return self.send_json(409, {"error": "Email or mobile number is already registered."})
                uid = f"usr-{secrets.token_hex(5)}"
                conn.execute(
                    "INSERT INTO users (id, name, email, mobile, password_hash, role, created_at) VALUES (?,?,?,?,?,?,?)",
                    (uid, name, email, mobile, hash_password(password), role, datetime.now(timezone.utc).isoformat()),
                )
                conn.commit()
            return self.send_json(201, {"user": {"id": uid, "name": name, "email": email, "mobile": mobile, "role": role}})

        if path == "/api/auth/login":
            ident = str(body.get("identifier", "")).strip().lower()
            password = str(body.get("password", ""))
            with get_conn() as conn:
                user = conn.execute(
                    "SELECT * FROM users WHERE LOWER(email)=? OR mobile=?", (ident, ident)
                ).fetchone()
            if not user or not verify_password(password, user["password_hash"]):
                return self.send_json(401, {"error": "Invalid email/mobile or password."})
            return self.send_json(
                200,
                {"user": {"id": user["id"], "name": user["name"], "email": user["email"], "mobile": user["mobile"], "role": user["role"]}},
            )

        return self.send_json(404, {"error": "Endpoint not found"})

    def do_PATCH(self) -> None:
        path = unquote(urlparse(self.path).path)
        if not path.startswith("/api/complaints/"):
            return self.send_json(404, {"error": "Endpoint not found"})
        cid = path.split("/api/complaints/", 1)[1].strip()
        try:
            body = self.read_json()
        except Exception as exc:
            return self.send_json(400, {"error": f"Invalid JSON: {exc}"})

        with get_conn() as conn:
            row = conn.execute("SELECT * FROM complaints WHERE id = ?", (cid,)).fetchone()
            if not row:
                return self.send_json(404, {"error": "Complaint not found"})

            status = body.get("status", row["status"])
            if status not in ALLOWED_STATUSES:
                return self.send_json(400, {"error": "Invalid status value"})

            assigned_team = body.get("assignedTeamId", row["assigned_team_id"])
            assigned_team = assigned_team if assigned_team else None
            progress = max(0, min(100, int(body.get("progress", row["progress"]))))
            target_date = body.get("targetDate", row["target_date"])
            completion_date = body.get("completionDate", row["completion_date"])
            notes = body.get("notes", row["notes"])

            conn.execute(
                """UPDATE complaints
                   SET status=?, assigned_team_id=?, progress=?, target_date=?, completion_date=?, notes=?
                   WHERE id=?""",
                (status, assigned_team, progress, target_date, completion_date, notes, cid),
            )
            hist_note = str(body.get("historyNote", "")).strip()
            if hist_note or status != row["status"]:
                conn.execute(
                    "INSERT INTO complaint_history (complaint_id, status, event_date, note) VALUES (?,?,?,?)",
                    (cid, status, date.today().isoformat(), hist_note or f"Status updated to {status}."),
                )
            conn.commit()
            updated = conn.execute("SELECT * FROM complaints WHERE id = ?", (cid,)).fetchone()
            return self.send_json(200, {"complaint": serialize_complaint(conn, updated)})

    def do_DELETE(self) -> None:
        path = unquote(urlparse(self.path).path)
        if not path.startswith("/api/complaints/"):
            return self.send_json(404, {"error": "Endpoint not found"})
        cid = path.split("/api/complaints/", 1)[1].strip()
        with get_conn() as conn:
            cur = conn.execute("DELETE FROM complaints WHERE id = ?", (cid,))
            conn.commit()
            if cur.rowcount == 0:
                return self.send_json(404, {"error": "Complaint not found"})
        return self.send_json(200, {"deleted": cid})


def main() -> None:
    parser = argparse.ArgumentParser(description="Smart Road Care SQLite Server")
    parser.add_argument("--host", default="127.0.0.1", help="Bind address (default: 127.0.0.1)")
    parser.add_argument("--port", type=int, default=8080, help="Port number (default: 8080)")
    args = parser.parse_args()

    init_db()
    server = ThreadingHTTPServer((args.host, args.port), SmartRoadCareHandler)
    print(f"Smart Road Care server running at http://{args.host}:{args.port}")
    print(f"SQLite database: {DB_PATH}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down...")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
