"""
Reseed the zones table with the 4 Vyttila cardinal zones.
Clears existing zones and inserts the new ones.
Existing orders and agents that had old zone_ids will have zone_id set to NULL (reset).
"""
import sqlite3
import os

DB_PATH = os.path.join(os.path.dirname(__file__), "easydelivery.db")

conn = sqlite3.connect(DB_PATH)
cursor = conn.cursor()

# Reset zone references to avoid FK constraint issues
cursor.execute("UPDATE orders SET zone_id = NULL")
cursor.execute("UPDATE agents SET zone_id = NULL")
cursor.execute("UPDATE users SET zone_id = NULL")

# Clear existing zones
cursor.execute("DELETE FROM zones")

# Insert the 4 new Vyttila-centred zones in a specific order so their IDs match ZONE_NORTH=1 etc.
zones = [
    (1, "Vyttila North", "North Kochi",   10.0300, 76.3049),
    (2, "Vyttila South", "South Kochi",    9.8900, 76.3049),
    (3, "Vyttila East",  "East Ernakulam", 9.9604, 76.3800),
    (4, "Vyttila West",  "West Kochi",     9.9604, 76.2300),
]

cursor.executemany(
    "INSERT INTO zones (zone_id, name, district, center_lat, center_lng) VALUES (?, ?, ?, ?, ?)",
    zones
)

conn.commit()
conn.close()
print("✅ Zones reseeded with 4 Vyttila cardinal zones.")
