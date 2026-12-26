# Smart Road Care – Digital Road Damage Reporting and Maintenance Management System

A modern, responsive civic web platform enabling citizens to report road damage with photo evidence and GPS coordinates, track complaints through a 5-stage maintenance lifecycle, and empower municipal administrators and road crews to manage repairs efficiently.

## Project Structure

- `index.html` – Complete responsive semantic HTML5 application (all 8 sections/pages + modals)
- `styles.css` – Blue, white, and light grey civic-tech design system (Vanilla CSS, responsive across mobile, tablet, and desktop)
- `app.js` – Dual-mode frontend logic: connects to the SQLite REST API when served by `server.py`, or automatically uses **IndexedDB** (`localStorage` fallback) with pre-seeded sample data when opened statically
- `server.py` – Zero-dependency Python 3 backend server (`http.server` + `sqlite3`) with PBKDF2 password hashing, image uploads saved to `uploads/`, and auto-seeded `smart_road_care.db`
- `assets/` – Generated realistic road damage and repaired road photographs

## Quick Start

### Option 1: Run with SQLite Backend (Recommended)
No `pip install` required—uses Python 3 standard library:

```bash
cd smart-road-care
python3 server.py --port 8080
```

Then open `http://localhost:8080` in your browser. The SQLite database (`smart_road_care.db`) is created and seeded automatically on first launch.

### Option 2: Open Statically
Open `index.html` directly in any modern browser. All data, uploaded photos, status updates, and feedback persist locally in **IndexedDB** with sample data pre-loaded.

## Demo Login Accounts

- **Citizen Account:** `citizen@smartroadcare.in` / `password123`
- **Admin Account:** `admin@smartroadcare.gov.in` / `admin123`
