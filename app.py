from flask import Flask, render_template, request, redirect, jsonify
from flask_cors import CORS
import sqlite3
import qrcode
import os

app = Flask(__name__)
CORS(app)

# ================= DATABASE =================
def get_db_connection():
    return sqlite3.connect("database.db")

def init_db():
    conn = get_db_connection()
    cursor = conn.cursor()

    # Students table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS students (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT,
        address TEXT,
        mobile TEXT
    )
    """)

    # Routes table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS routes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        route_name TEXT,
        price INTEGER
    )
    """)

    # Passes table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS passes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        student_id INTEGER,
        route_id INTEGER,
        status TEXT,
        qr_path TEXT
    )
    """)

    # Applications table (for signup/payment data)
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS applications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        student_name TEXT,
        enrollment TEXT UNIQUE,
        mobile TEXT,
        email TEXT,
        dept TEXT,
        aadhaar TEXT,
        route_id INTEGER,
        route_title TEXT,
        fee INTEGER,
        status TEXT DEFAULT 'pending',
        payment_method TEXT,
        pass_id TEXT,
        valid_till TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    """)

    conn.commit()
    conn.close()

init_db()

# ================= HOME =================
@app.route("/")
def home():
    return render_template("index.html")

# ================= REGISTER =================
@app.route("/register", methods=["POST"])
def register():
    name = request.form["name"]
    address = request.form["address"]
    mobile = request.form["mobile"]

    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute(
        "INSERT INTO students (name, address, mobile) VALUES (?, ?, ?)",
        (name, address, mobile)
    )

    student_id = cursor.lastrowid
    conn.commit()
    conn.close()

    return redirect(f"/select_route/{student_id}")

# ================= ROUTE SELECT =================
@app.route("/select_route/<int:student_id>", methods=["GET", "POST"])
def select_route(student_id):
    conn = get_db_connection()
    cursor = conn.cursor()

    if request.method == "POST":
        route_id = request.form["route_id"]

        # fake payment
        status = "paid"

        # generate QR
        qr_data = f"StudentID:{student_id}, Route:{route_id}"
        qr_img = qrcode.make(qr_data)

        qr_folder = "static/qr_codes"
        os.makedirs(qr_folder, exist_ok=True)

        qr_path = f"{qr_folder}/qr_{student_id}.png"
        qr_img.save(qr_path)

        cursor.execute(
            "INSERT INTO passes (student_id, route_id, status, qr_path) VALUES (?, ?, ?, ?)",
            (student_id, route_id, status, qr_path)
        )

        conn.commit()
        conn.close()

        return f"Pass Generated! <br><img src='/{qr_path}' width='200'>"

    # GET request → show routes
    routes = cursor.execute("SELECT * FROM routes").fetchall()
    conn.close()

    return render_template("routes.html", routes=routes, student_id=student_id)

# ================= ADMIN =================
@app.route("/admin")
def admin():
    conn = get_db_connection()
    cursor = conn.cursor()

    total_users = cursor.execute("SELECT COUNT(*) FROM students").fetchone()[0]
    total_pass = cursor.execute("SELECT COUNT(*) FROM passes").fetchone()[0]
    paid = cursor.execute("SELECT COUNT(*) FROM passes WHERE status='paid'").fetchone()[0]

    conn.close()

    return f"""
    <h2>Admin Dashboard</h2>
    Total Users: {total_users} <br>
    Total Passes: {total_pass} <br>
    Paid: {paid}
    """

# ================= SAVE APPLICATION (from signup/payment) =================
@app.route("/save_application", methods=["POST"])
def save_application():
    try:
        data = request.get_json()
        
        conn = get_db_connection()
        cursor = conn.cursor()

        # Insert application data
        cursor.execute("""
            INSERT INTO applications (
                student_name, enrollment, mobile, email, dept, aadhaar,
                route_id, route_title, fee, status, payment_method
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            data.get('student_name'),
            data.get('enrollment'),
            data.get('mobile'),
            data.get('email'),
            data.get('dept'),
            data.get('aadhaar', ''),
            data.get('route_id'),
            data.get('route_title'),
            data.get('fee'),
            'approved',  # After payment, status is approved
            data.get('payment_method', 'upi')
        ))

        conn.commit()
        app_id = cursor.lastrowid
        conn.close()

        return jsonify({"success": True, "message": "Application saved successfully", "application_id": app_id})
    except Exception as e:
        return jsonify({"success": False, "message": str(e)}), 500

# ================= GET APPLICATIONS (for admin panel) =================
@app.route("/get_applications", methods=["GET"])
def get_applications():
    try:
        conn = get_db_connection()
        cursor = conn.cursor()

        # Fetch all applications
        applications = cursor.execute("""
            SELECT id, student_name, enrollment, mobile, email, dept, aadhaar,
                   route_title, fee, status, payment_method, created_at
            FROM applications
            ORDER BY created_at DESC
        """).fetchall()

        conn.close()

        # Convert to list of dictionaries
        apps = []
        for app in applications:
            apps.append({
                'id': app[0],
                'student_name': app[1],
                'enrollment': app[2],
                'mobile': app[3],
                'email': app[4],
                'dept': app[5],
                'aadhaar': app[6],
                'route_title': app[7],
                'fee': app[8],
                'status': app[9],
                'payment_method': app[10],
                'created_at': app[11]
            })

        return jsonify({"success": True, "applications": apps})
    except Exception as e:
        return jsonify({"success": False, "message": str(e)}), 500

# ================= RUN =================
if __name__ == "__main__":
    app.run(debug=True)