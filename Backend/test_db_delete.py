import sqlite3

def get_db():
    conn = sqlite3.connect("easydelivery.db")
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn

conn = get_db()
cursor = conn.cursor()

agent_id = 4
cursor.execute("SELECT * FROM agents WHERE agent_id = ?", (agent_id,))
agent = cursor.fetchone()
if not agent:
    print("Agent not found.")
else:
    print("Agent exists:", dict(agent))
    try:
        cursor.execute("UPDATE orders SET assigned_agent = NULL WHERE assigned_agent = ?", (agent_id,))
        cursor.execute("DELETE FROM routes WHERE agent_id = ?", (agent_id,))
        cursor.execute("DELETE FROM agents WHERE agent_id = ?", (agent_id,))
        cursor.execute("DELETE FROM users WHERE user_id = ?", (agent["user_id"],))
        conn.commit()
        print("Success!")
    except Exception as e:
        print("Error during deletion:", type(e).__name__, str(e))
conn.close()
