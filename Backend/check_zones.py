import sqlite3
conn = sqlite3.connect("easydelivery.db")
rows = list(conn.execute("SELECT zone_id, name FROM zones"))
conn.close()
print(rows)
