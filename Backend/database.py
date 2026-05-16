import sqlite3
import os
from passlib.context import CryptContext

DB_PATH = os.path.join(os.path.dirname(__file__), "easydelivery.db")
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# ── Warehouse (Vyttila, Kochi) ───────────────────────────────────────────────
WAREHOUSE_LAT = 9.9604
WAREHOUSE_LNG = 76.3049

# Zone IDs of the 4 cardinal zones (must match the IDs inserted by seed_db)
ZONE_NORTH = 1
ZONE_SOUTH = 2
ZONE_EAST  = 3
ZONE_WEST  = 4


def get_zone_for_coords(lat: float, lng: float) -> int:
    """Return the zone_id for a delivery coordinate relative to the Vyttila warehouse.
    The dominant angular delta (lat vs lng) determines the cardinal axis.
    """
    d_lat = lat - WAREHOUSE_LAT   # positive = North
    d_lng = lng - WAREHOUSE_LNG   # positive = East

    if abs(d_lat) >= abs(d_lng):
        return ZONE_NORTH if d_lat >= 0 else ZONE_SOUTH
    else:
        return ZONE_EAST if d_lng >= 0 else ZONE_WEST


def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db():
    conn = get_db()
    cursor = conn.cursor()

    cursor.executescript("""
        CREATE TABLE IF NOT EXISTS users (
            user_id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            phone TEXT,
            password_hash TEXT NOT NULL,
            role TEXT NOT NULL CHECK(role IN ('manager', 'agent')),
            zone_id INTEGER,
            address TEXT,
            gender TEXT,
            license_image_url TEXT,
            is_approved INTEGER DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS agents (
            agent_id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER UNIQUE,
            name TEXT NOT NULL,
            phone TEXT,
            zone_id INTEGER,
            status TEXT DEFAULT 'active' CHECK(status IN ('active', 'inactive', 'on_leave')),
            is_online INTEGER DEFAULT 0,
            current_lat REAL DEFAULT 0.0,
            current_lng REAL DEFAULT 0.0,
            profile_image TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(user_id)
        );

        CREATE TABLE IF NOT EXISTS zones (
            zone_id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            district TEXT,
            center_lat REAL DEFAULT 0.0,
            center_lng REAL DEFAULT 0.0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS orders (
            order_id INTEGER PRIMARY KEY AUTOINCREMENT,
            customer_name TEXT NOT NULL,
            customer_phone TEXT,
            address TEXT NOT NULL,
            latitude REAL DEFAULT 0.0,
            longitude REAL DEFAULT 0.0,
            zone_id INTEGER,
            status TEXT DEFAULT 'pending' CHECK(status IN ('pending', 'assigned', 'in_transit', 'delivered', 'cancelled')),
            assigned_agent INTEGER,
            items TEXT DEFAULT '[]',
            total_amount REAL DEFAULT 0.0,
            payment_mode TEXT DEFAULT 'cod' CHECK(payment_mode IN ('prepaid', 'cod')),
            notes TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            delivered_at TIMESTAMP,
            FOREIGN KEY (assigned_agent) REFERENCES agents(agent_id),
            FOREIGN KEY (zone_id) REFERENCES zones(zone_id)
        );

        CREATE TABLE IF NOT EXISTS routes (
            route_id INTEGER PRIMARY KEY AUTOINCREMENT,
            agent_id INTEGER NOT NULL,
            order_sequence TEXT NOT NULL,
            total_distance REAL DEFAULT 0.0,
            total_time REAL DEFAULT 0.0,
            route_polyline TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (agent_id) REFERENCES agents(agent_id)
        );
    """)

    # Migrations for existing databases
    migrations = [
        "ALTER TABLE agents ADD COLUMN is_online INTEGER DEFAULT 0",
        "ALTER TABLE users ADD COLUMN is_approved INTEGER DEFAULT 0",
        "ALTER TABLE users ADD COLUMN address TEXT",
        "ALTER TABLE users ADD COLUMN gender TEXT",
        "ALTER TABLE users ADD COLUMN license_image_url TEXT",
        "ALTER TABLE orders ADD COLUMN payment_mode TEXT DEFAULT 'cod'",
        "ALTER TABLE orders ADD COLUMN notes TEXT",
        "ALTER TABLE orders ADD COLUMN delivered_at TIMESTAMP",
        "ALTER TABLE orders ADD COLUMN total_amount REAL DEFAULT 0.0",
        "ALTER TABLE orders ADD COLUMN items TEXT DEFAULT '[]'",
    ]
    for mig in migrations:
        try:
            cursor.execute(mig)
        except sqlite3.OperationalError:
            pass  # Column already exists

    conn.commit()
    conn.close()
def seed_db():
    conn = get_db()
    cursor = conn.cursor()

    # Check if already seeded
    cursor.execute("SELECT COUNT(*) FROM users")
    if cursor.fetchone()[0] > 0:
        conn.close()
        return

    # --- Users ---
    users = [
        ("Admin Manager", "admin@logistics.com", "9000000001", pwd_context.hash("admin123"), "manager", None, 1),
    ]
    cursor.executemany(
        "INSERT INTO users (name, email, phone, password_hash, role, zone_id, is_approved) VALUES (?, ?, ?, ?, ?, ?, ?)",
        users,
    )

    # --- Zones (4 cardinal zones centered on Vyttila warehouse) ---
    zones = [
        ("Vyttila North", "North Kochi",  10.0300, 76.3049),
        ("Vyttila South", "South Kochi",   9.8900, 76.3049),
        ("Vyttila East",  "East Ernakulam", 9.9604, 76.3800),
        ("Vyttila West",  "West Kochi",     9.9604, 76.2300),
    ]
    cursor.executemany(
        "INSERT INTO zones (name, district, center_lat, center_lng) VALUES (?, ?, ?, ?)",
        zones
    )

    conn.commit()
    conn.close()
    print("✅ Database initialized with Admin Manager and Test Zones")
