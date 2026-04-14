from __future__ import annotations

import os
import random
import string
import sqlite3
from datetime import date, datetime, timedelta

from flask import Flask, jsonify, request
from flask_cors import CORS

app = Flask(__name__)
CORS(app)  # Allow browser -> API calls

# ----------------------------
# Optional Twilio (not required for local testing)
# ----------------------------
try:
    from twilio.rest import Client  # type: ignore
except Exception:
    Client = None  # type: ignore

account_sid = os.getenv("TWILIO_ACCOUNT_SID")
auth_token = os.getenv("TWILIO_AUTH_TOKEN")
twilio_number = os.getenv("TWILIO_PHONE_NUMBER")
client = None
if Client and account_sid and auth_token and twilio_number:
    client = Client(account_sid, auth_token)


def send_otp_sms(mobile: str, otp: str) -> bool:
    """
    For demo/workable mode:
    - If Twilio configured: send SMS
    - Otherwise: print OTP to console
    """
    if client:
        try:
            # Assuming Indian numbers (with +91)
            client.messages.create(
                body=f"Your OTP for GUNI DigiPass is {otp}",
                from_=twilio_number,
                to=f"+91{mobile}",
            )
            print(f"OTP sent to {mobile}")
            return True
        except Exception as e:
            print(f"Failed to send OTP via Twilio: {e}")
            return False

    # Local/dev fallback: OTP is visible in server logs
    print(f"OTP for {mobile}: {otp}")
    return True


# ----------------------------
# SQLite DB config (NO extra download needed)
# ----------------------------
DB_PATH = os.path.join(os.path.dirname(__file__), "kdp.db")


def get_db_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    # Enforce FK constraints in SQLite
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def ensure_column(conn: sqlite3.Connection, table: str, col_name: str, col_def: str) -> None:
    cur = conn.execute(f"PRAGMA table_info({table})")
    cols = {row["name"] for row in cur.fetchall()}
    if col_name not in cols:
        conn.execute(f"ALTER TABLE {table} ADD COLUMN {col_def}")


def init_db() -> None:
    """
    Creates tables if missing and performs small migrations for older DBs.
    """
    conn = get_db_connection()
    try:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS students (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                enrollment TEXT UNIQUE NOT NULL,
                student_name TEXT NOT NULL,
                department TEXT,
                is_active INTEGER DEFAULT 1
            )
            """
        )

        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                enrollment TEXT UNIQUE,
                name TEXT,
                mobile TEXT UNIQUE,
                email TEXT,
                aadhaar TEXT UNIQUE,
                dept TEXT,
                otp TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (enrollment) REFERENCES students(enrollment)
            )
            """
        )

        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS applications (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                student_name TEXT,
                enrollment TEXT,
                mobile TEXT,
                email TEXT,
                aadhaar TEXT,
                dept TEXT,
                route_id INTEGER,
                route_title TEXT,
                fee INTEGER,
                status TEXT DEFAULT 'pending',
                pass_id TEXT UNIQUE,
                issued_date DATE,
                valid_till DATE,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (enrollment) REFERENCES users(enrollment)
            )
            """
        )

        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS audit_log (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER,
                action TEXT,
                details TEXT,
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id)
            )
            """
        )

        # Minimal migrations for older DBs
        ensure_column(conn, "applications", "aadhaar", "aadhaar TEXT")
        ensure_column(conn, "applications", "pass_id", "pass_id TEXT")
        ensure_column(conn, "applications", "issued_date", "issued_date DATE")
        ensure_column(conn, "applications", "valid_till", "valid_till DATE")

        # Seed students if table is empty
        cur = conn.execute("SELECT COUNT(*) as cnt FROM students")
        cnt = cur.fetchone()["cnt"]
        if cnt == 0:
            sample_students = [
                ("23012021001", "Rajesh Kumar", "Computer Science"),
                ("23012021002", "Priya Sharma", "Computer Science"),
                ("23012021003", "Arjun Patel", "Mechanical Engineering"),
                ("23012021004", "Neha Gupta", "Mechanical Engineering"),
                ("23012021005", "Vikas Singh", "Civil Engineering"),
                ("23012021006", "Ananya Verma", "Civil Engineering"),
                ("23012021007", "Rohan Desai", "Electrical Engineering"),
                ("23012021008", "Divya Nair", "Electrical Engineering"),
                ("23012021009", "Akshay Joshi", "Computer Science"),
                ("23012021010", "Pooja Yadav", "Information Technology"),
                ("23012021011", "Sandeep Kumar", "Information Technology"),
                ("23012021012", "Riya Singh", "Computer Science"),
                ("23012021013", "Harsh Pandey", "Mechanical Engineering"),
                ("23012021014", "Sneha Das", "Civil Engineering"),
                ("23012021015", "Deepak Verma", "Electrical Engineering"),
                ("23012021016", "Aisha Khan", "Information Technology"),
                ("23012021017", "Nikhil Sharma", "Computer Science"),
                ("23012021018", "Kavya Rao", "Mechanical Engineering"),
                ("23012021019", "Manish Gupta", "Civil Engineering"),
                ("23012021020", "Swati Mishra", "Electrical Engineering"),
            ]
            conn.executemany(
                "INSERT INTO students (enrollment, student_name, department) VALUES (?, ?, ?)",
                sample_students,
            )
            print("20 sample students inserted into sqlite database")

        # Seed users and applications if empty
        cur = conn.execute("SELECT COUNT(*) as cnt FROM users")
        user_cnt = cur.fetchone()["cnt"]
        if user_cnt == 0:
            sample_users = [
                ("23012021001", "Rajesh Kumar", "9876543210", "rajesh@guni.ac.in", "123456789012", "Computer Science"),
                ("23012021002", "Priya Sharma", "9876543211", "priya@guni.ac.in", "123456789013", "Computer Science"),
                ("23012021003", "Arjun Patel", "9876543212", "arjun@guni.ac.in", "123456789014", "Mechanical Engineering"),
            ]
            for enrollment, name, mobile, email, aadhaar, dept in sample_users:
                conn.execute("INSERT INTO users (enrollment, name, mobile, email, aadhaar, dept) VALUES (?, ?, ?, ?, ?, ?)",
                             (enrollment, name, mobile, email, aadhaar, dept))
            
            # Seed applications
            sample_apps = [
                ("Rajesh Kumar", "23012021001", "9876543210", "rajesh@guni.ac.in", "123456789012", "Computer Science", 1, "Ahmedabad - Ganpat University", 35000, "approved", "BP-2026-123456", "2026-04-10", "2027-04-10"),
                ("Priya Sharma", "23012021002", "9876543211", "priya@guni.ac.in", "123456789013", "Computer Science", 2, "Gandhinagar - Ganpat University", 28000, "pending", "BP-2026-123457", "2026-04-10", "2027-04-10"),
                ("Arjun Patel", "23012021003", "9876543212", "arjun@guni.ac.in", "123456789014", "Mechanical Engineering", 3, "Mehsana - Ganpat University", 12000, "approved", "BP-2026-123458", "2026-04-10", "2027-04-10"),
            ]
            conn.executemany("INSERT INTO applications (student_name, enrollment, mobile, email, aadhaar, dept, route_id, route_title, fee, status, pass_id, issued_date, valid_till) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", sample_apps)
            print("Sample users and applications inserted")

        conn.commit()
    finally:
        conn.close()


def otp_6() -> str:
    return "".join(random.choices(string.digits, k=6))


def generate_pass_id() -> str:
    yr = date.today().year
    rand = random.randint(100000, 999999)
    return f"BP-{yr}-{rand}"


def log_activity(user_id: int, action: str, details: str = "") -> None:
    conn = get_db_connection()
    try:
        conn.execute("INSERT INTO audit_log (user_id, action, details) VALUES (?, ?, ?)", (user_id, action, details))
        conn.commit()
    finally:
        conn.close()


def parse_date_safe(s: str | None) -> str | None:
    if not s:
        return None
    try:
        # sqlite DATE might already be 'YYYY-MM-DD'
        if isinstance(s, str) and len(s) >= 10:
            return s[:10]
        dt = datetime.fromisoformat(str(s))
        return dt.date().isoformat()
    except Exception:
        return str(s)


@app.route("/register", methods=["POST"])
def register():
    data = request.json or {}
    enrollment = (data.get("enrollment") or "").strip()
    name = (data.get("name") or "").strip()
    mobile = (data.get("mobile") or "").strip()
    email = (data.get("email") or "").strip()
    aadhaar = (data.get("aadhaar") or "").strip()
    dept = (data.get("dept") or "").strip()

    if not all([enrollment, name, mobile, email, aadhaar, dept]):
        return jsonify({"success": False, "message": "All fields required"}), 400

    otp = otp_6()
    conn = None
    try:
        conn = get_db_connection()
        cur = conn.execute(
            "SELECT * FROM students WHERE enrollment = ? AND is_active = 1",
            (enrollment,),
        )
        student = cur.fetchone()
        if not student:
            return (
                jsonify(
                    {
                        "success": False,
                        "message": "Invalid enrollment number. Only registered GUNI students can register.",
                    }
                ),
                400,
            )

        # enrollment uniqueness
        cur = conn.execute("SELECT 1 FROM users WHERE enrollment = ?", (enrollment,))
        if cur.fetchone():
            return jsonify({"success": False, "message": "This enrollment is already registered"}), 400

        conn.execute(
            """
            INSERT INTO users (enrollment, name, mobile, email, aadhaar, dept, otp)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (enrollment, name, mobile, email, aadhaar, dept, otp),
        )
        user_id = conn.lastrowid
        conn.commit()

        send_otp_sms(mobile, otp)
        log_activity(user_id, "register", f"Enrollment: {enrollment}, Mobile: {mobile}")
        # In demo mode (no Twilio), also return otp so you can test quickly.
        return jsonify(
            {
                "success": True,
                "message": "Signup successful. OTP sent.",
                "otp": otp if client is None else None,
            }
        )
    except sqlite3.IntegrityError:
        return jsonify({"success": False, "message": "Mobile number or Aadhaar already registered"}), 400
    except Exception as e:
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        if conn:
            conn.close()


@app.route("/login", methods=["POST"])
def login():
    data = request.json or {}
    enrollment = (data.get("enrollment") or "").strip() if data.get("enrollment") else None
    mobile = (data.get("mobile") or "").strip() if data.get("mobile") else None

    if not enrollment and not mobile:
        return jsonify({"success": False, "message": "Enrollment or mobile required"}), 400

    conn = None
    try:
        conn = get_db_connection()

        user_row = None
        if enrollment:
            cur = conn.execute(
                "SELECT * FROM students WHERE enrollment = ? AND is_active = 1",
                (enrollment,),
            )
            if not cur.fetchone():
                return jsonify({"success": False, "message": "Invalid enrollment number"}), 400

            cur = conn.execute("SELECT * FROM users WHERE enrollment = ?", (enrollment,))
            user_row = cur.fetchone()
        else:
            cur = conn.execute("SELECT * FROM users WHERE mobile = ?", (mobile,))
            user_row = cur.fetchone()

        if not user_row:
            return jsonify({"success": False, "message": "User not found. Please register first."}), 404

        otp = otp_6()
        conn.execute("UPDATE users SET otp = ? WHERE id = ?", (otp, user_row["id"]))
        conn.commit()

        send_otp_sms(user_row["mobile"], otp)
        return jsonify(
            {
                "success": True,
                "message": "OTP sent",
                "otp": otp if client is None else None,
                "user_id": user_row["id"],
                "user_mobile": user_row["mobile"],
                "enrollment": user_row["enrollment"],
            }
        )
    except Exception as e:
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        if conn:
            conn.close()


@app.route("/verify_otp", methods=["POST"])
def verify_otp():
    data = request.json or {}
    mobile = (data.get("mobile") or "").strip()
    otp = (data.get("otp") or "").strip()

    if not mobile or not otp:
        return jsonify({"success": False, "message": "Mobile and OTP required"}), 400

    conn = None
    try:
        conn = get_db_connection()
        cur = conn.execute("SELECT * FROM users WHERE mobile = ? AND otp = ?", (mobile, otp))
        user = cur.fetchone()

        if not user:
            return jsonify({"success": False, "message": "Invalid OTP"}), 400

        conn.execute("UPDATE users SET otp = NULL WHERE mobile = ?", (mobile,))
        conn.commit()

        log_activity(user["id"], "login", f"Mobile: {mobile}")

        return jsonify(
            {
                "success": True,
                "message": "Login successful",
                "user": {
                    "id": user["id"],
                    "enrollment": user["enrollment"],
                    "name": user["name"],
                    "mobile": user["mobile"],
                    "email": user["email"],
                    "dept": user["dept"],
                },
            }
        )
    except Exception as e:
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        if conn:
            conn.close()


@app.route("/submit_application", methods=["POST"])
def submit_application():
    data = request.json or {}

    required_fields = [
        "student_name",
        "enrollment",
        "mobile",
        "email",
        "aadhaar",
        "dept",
        "route_id",
        "route_title",
        "fee",
    ]
    if not all(field in data for field in required_fields):
        return jsonify({"success": False, "message": "Missing required fields"}), 400

    conn = None
    try:
        conn = get_db_connection()

        # Generate pass_id inside backend so verification can be DB-based too.
        pass_id = generate_pass_id()
        issued_date = date.today().isoformat()
        valid_till = (date.today() + timedelta(days=365)).isoformat()

        conn.execute(
            """
            INSERT INTO applications (
                student_name, enrollment, mobile, email, aadhaar, dept,
                route_id, route_title, fee, status, pass_id, issued_date, valid_till
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)
            """,
            (
                data["student_name"],
                data["enrollment"],
                data["mobile"],
                data["email"],
                data["aadhaar"],
                data["dept"],
                int(data["route_id"]),
                data["route_title"],
                int(data["fee"]),
                pass_id,
                issued_date,
                valid_till,
            ),
        )
        conn.commit()

        # Log activity
        cur = conn.execute("SELECT id FROM users WHERE enrollment = ?", (data["enrollment"],))
        user_row = cur.fetchone()
        if user_row:
            log_activity(user_row["id"], "apply_pass", f"Pass ID: {pass_id}, Fee: {data['fee']}, Route: {data['route_title']}")

        return jsonify(
            {
                "success": True,
                "message": "Application submitted successfully",
                "pass_id": pass_id,
                "issued_date": issued_date,
                "valid_till": valid_till,
            }
        )
    except sqlite3.IntegrityError:
        return jsonify({"success": False, "message": "Application already exists"}), 400
    except Exception as e:
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        if conn:
            conn.close()


@app.route("/verify_pass", methods=["POST"])
def verify_pass():
    data = request.json or {}
    pass_id = (data.get("pass_id") or "").strip()
    if not pass_id:
        return jsonify({"success": False, "message": "pass_id required"}), 400

    conn = None
    try:
        conn = get_db_connection()
        cur = conn.execute("SELECT * FROM applications WHERE pass_id = ?", (pass_id,))
        app_row = cur.fetchone()
        if not app_row:
            return jsonify({"success": False, "message": "Pass not found"}), 404

        record = {
            "fullname": app_row["student_name"],
            "enrollment": app_row["enrollment"],
            "department": app_row["dept"],
            "passId": app_row["pass_id"],
            "routeTitle": app_row["route_title"],
            "issueDate": parse_date_safe(app_row["issued_date"]),
            "validTill": parse_date_safe(app_row["valid_till"]),
        }
        return jsonify({"success": True, "message": "Pass valid", "record": record})
    finally:
        if conn:
            conn.close()


# ----------------------------
# Admin routes
# ----------------------------
@app.route("/admin/applications", methods=["GET"])
def get_applications():
    conn = None
    try:
        conn = get_db_connection()
        cur = conn.execute(
            """
            SELECT
                a.id,
                a.student_name,
                a.enrollment,
                a.mobile,
                a.email,
                a.aadhaar,
                a.dept,
                a.route_id,
                a.route_title,
                a.fee,
                a.status,
                a.created_at,
                a.pass_id
            FROM applications a
            ORDER BY a.created_at DESC
            """
        )
        apps = [dict(r) for r in cur.fetchall()]
        return jsonify(apps)
    finally:
        if conn:
            conn.close()


@app.route("/admin/audit_logs", methods=["GET"])
def get_audit_logs():
    conn = None
    try:
        conn = get_db_connection()
        cur = conn.execute(
            """
            SELECT a.id, a.user_id, a.action, a.details, a.timestamp, u.name, u.enrollment
            FROM audit_log a
            LEFT JOIN users u ON a.user_id = u.id
            ORDER BY a.timestamp DESC
            """
        )
        logs = [dict(r) for r in cur.fetchall()]
        return jsonify(logs)
    finally:
        if conn:
            conn.close()


@app.route("/admin/applications/<int:app_id>/status", methods=["PUT"])
def update_application_status(app_id: int):
    data = request.json or {}
    status = (data.get("status") or "").strip()
    if status not in ["pending", "approved", "rejected"]:
        return jsonify({"success": False, "message": "Invalid status"}), 400

    conn = None
    try:
        conn = get_db_connection()
        conn.execute("UPDATE applications SET status = ? WHERE id = ?", (status, app_id))
        conn.commit()
        return jsonify({"success": True, "message": f"Application {status}"})
    except Exception as e:
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        if conn:
            conn.close()


# ----------------------------
# Reports routes
# ----------------------------
def _parse_created_at(v) -> datetime:
    # SQLite default CURRENT_TIMESTAMP: 'YYYY-MM-DD HH:MM:SS'
    if isinstance(v, datetime):
        return v
    s = str(v)
    try:
        return datetime.fromisoformat(s)
    except Exception:
        # Try common sqlite format
        return datetime.strptime(s.split(".")[0], "%Y-%m-%d %H:%M:%S")


def generate_chart_data(applications: list[dict], report_type: str) -> dict:
    if report_type == "monthly":
        monthly = {}
        for a in applications:
            dt = _parse_created_at(a["created_at"])
            month_key = dt.strftime("%Y-%m")
            monthly[month_key] = monthly.get(month_key, 0) + 1
        labels = sorted(monthly.keys())
        data = [monthly[k] for k in labels]
        return {"main": {"title": "Monthly Application Trends", "labels": labels, "data": data}}

    if report_type == "department":
        dept_data = {}
        for a in applications:
            dept = a.get("dept") or "Unknown"
            dept_data[dept] = dept_data.get(dept, 0) + 1
        return {"main": {"title": "Applications by Department", "labels": list(dept_data.keys()), "data": list(dept_data.values())}}

    if report_type == "routes":
        route_data = {}
        for a in applications:
            route = a.get("route_title") or ""
            route_key = route[:20] + "..." if len(route) > 20 else route
            route_data[route_key] = route_data.get(route_key, 0) + 1
        return {"main": {"title": "Route Popularity", "labels": list(route_data.keys()), "data": list(route_data.values())}}

    # overview
    status_data = {"approved": 0, "pending": 0, "rejected": 0}
    for a in applications:
        status_data[a.get("status") or "pending"] = status_data.get(a.get("status") or "pending", 0) + 1
    return {
        "main": {
            "title": "Application Status Overview",
            "labels": ["Approved", "Pending", "Rejected"],
            "data": [status_data["approved"], status_data["pending"], status_data["rejected"]],
        }
    }


@app.route("/reports/data", methods=["GET"])
def get_reports_data():
    report_type = request.args.get("type", "overview")
    time_period = request.args.get("period", "all")
    status_filter = request.args.get("status", "all")

    conn = None
    try:
        conn = get_db_connection()
        cur = conn.execute("SELECT * FROM applications")
        applications = [dict(r) for r in cur.fetchall()]

        # Filter in Python (small dataset demo)
        filtered = []
        for a in applications:
            if status_filter != "all" and (a.get("status") != status_filter):
                continue

            if time_period != "all":
                created = _parse_created_at(a["created_at"]).date()
                today = date.today()

                if time_period == "this-month":
                    if created.year != today.year or created.month != today.month:
                        continue
                elif time_period == "last-month":
                    # Get last month year/month
                    first_this_month = today.replace(day=1)
                    last_month_end = first_this_month - timedelta(days=1)
                    if created.year != last_month_end.year or created.month != last_month_end.month:
                        continue
                elif time_period == "this-semester":
                    # semester starts in July
                    if created.year != today.year or created.month < 7:
                        continue
                elif time_period == "last-semester":
                    if created.year != today.year or created.month >= 7:
                        continue

            filtered.append(a)

        total_apps = len(filtered)
        approved_apps = len([app for app in filtered if app.get("status") == "approved"])
        revenue = sum(int(app.get("fee") or 0) for app in filtered if app.get("status") == "approved")

        # growth (only for this-month)
        growth_rate = 0
        if time_period == "this-month":
            today = date.today()
            first_this_month = today.replace(day=1)
            first_last_month = (first_this_month.replace(day=1) - timedelta(days=1)).replace(day=1)
            # counts
            this_month_cnt = sum(
                1
                for app in filtered
                if _parse_created_at(app["created_at"]).date().year == today.year
                and _parse_created_at(app["created_at"]).date().month == today.month
            )
            last_month_cnt = sum(
                1
                for app in applications
                if _parse_created_at(app["created_at"]).date().year == first_last_month.year
                and _parse_created_at(app["created_at"]).date().month == first_last_month.month
            )
            if last_month_cnt > 0:
                growth_rate = round(((this_month_cnt - last_month_cnt) / last_month_cnt) * 100, 1)

        charts = generate_chart_data(filtered, report_type)

        # Always include department/route for extra panels used by existing UI
        dept_data = {}
        route_data = {}
        for a in filtered:
            dept = a.get("dept") or "Unknown"
            dept_data[dept] = dept_data.get(dept, 0) + 1
            route = a.get("route_title") or "—"
            route_data[route] = route_data.get(route, 0) + 1

        return jsonify(
            {
                "applications": filtered,
                "metrics": {"total": total_apps, "approved": approved_apps, "revenue": revenue, "growth": growth_rate},
                "charts": {
                    **charts,
                    "department": {"labels": list(dept_data.keys()), "data": list(dept_data.values())},
                    "route": {"labels": list(route_data.keys()), "data": list(route_data.values())},
                },
            }
        )
    finally:
        if conn:
            conn.close()


if __name__ == "__main__":
    init_db()
    print(f"SQLite DB ready at: {DB_PATH}")
    app.run(debug=True, host="127.0.0.1", port=5000)

