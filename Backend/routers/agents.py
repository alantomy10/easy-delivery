from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from database import get_db
from auth_utils import pwd_context

router = APIRouter(prefix="/api", tags=["agents"])


class AgentCreate(BaseModel):
    name: str
    phone: str | None = None
    zone_id: int | None = None
    email: str | None = None
    password: str = "password123"
    address: str | None = None
    gender: str | None = None
    license_image_url: str | None = None


class AgentUpdate(BaseModel):
    name: str | None = None
    phone: str | None = None
    zone_id: int | None = None
    status: str | None = None
    is_online: bool | None = None


class LocationUpdate(BaseModel):
    latitude: float
    longitude: float


@router.get("/agents")
def get_agents(status: str | None = None):
    conn = get_db()
    cursor = conn.cursor()

    query = """
        SELECT a.*, u.email, u.address, u.gender, u.license_image_url
        FROM agents a
        LEFT JOIN users u ON a.user_id = u.user_id
    """
    if status:
        query += " WHERE a.status = ? ORDER BY a.name"
        cursor.execute(query, (status,))
    else:
        query += " ORDER BY a.name"
        cursor.execute(query)

    agents = [dict(row) for row in cursor.fetchall()]
    conn.close()
    return agents


@router.get("/agents/pending-approval")
def get_pending_agents():
    """Get all agents pending approval"""
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT a.*, u.email, u.address, u.gender, u.license_image_url, u.is_approved
        FROM agents a
        JOIN users u ON a.user_id = u.user_id
        WHERE u.is_approved = 0
        ORDER BY a.created_at DESC
    """)
    agents = [dict(row) for row in cursor.fetchall()]
    conn.close()
    return agents


@router.get("/agents/{agent_id}")
def get_agent(agent_id: int):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT a.*, u.email, u.address, u.gender, u.license_image_url
        FROM agents a
        LEFT JOIN users u ON a.user_id = u.user_id
        WHERE a.agent_id = ?
    """, (agent_id,))
    agent = cursor.fetchone()
    conn.close()

    if not agent:
        raise HTTPException(status_code=404, detail="Agent not found")

    return dict(agent)


@router.post("/agents")
def create_agent(agent: AgentCreate):
    conn = get_db()
    cursor = conn.cursor()

    # Create user account first (managers create pre-approved agents)
    email = agent.email or f"{agent.name.lower().replace(' ', '.')}@logistics.com"
    try:
        cursor.execute(
            """INSERT INTO users (name, email, phone, password_hash, role, zone_id, address, gender, license_image_url, is_approved)
               VALUES (?, ?, ?, ?, 'agent', ?, ?, ?, ?, 1)""",
            (agent.name, email, agent.phone, pwd_context.hash(agent.password), agent.zone_id,
             agent.address, agent.gender, agent.license_image_url),
        )
        user_id = cursor.lastrowid
    except Exception:
        conn.close()
        raise HTTPException(status_code=400, detail="Email already exists")

    cursor.execute(
        "INSERT INTO agents (user_id, name, phone, zone_id) VALUES (?, ?, ?, ?)",
        (user_id, agent.name, agent.phone, agent.zone_id),
    )
    agent_id = cursor.lastrowid
    conn.commit()

    cursor.execute("SELECT * FROM agents WHERE agent_id = ?", (agent_id,))
    new_agent = dict(cursor.fetchone())
    conn.close()

    return new_agent


@router.put("/agents/{agent_id}")
def update_agent(agent_id: int, update: AgentUpdate):
    conn = get_db()
    cursor = conn.cursor()

    cursor.execute("SELECT * FROM agents WHERE agent_id = ?", (agent_id,))
    if not cursor.fetchone():
        conn.close()
        raise HTTPException(status_code=404, detail="Agent not found")

    updates = []
    params = []

    if update.name is not None:
        updates.append("name = ?")
        params.append(update.name)
    if update.phone is not None:
        updates.append("phone = ?")
        params.append(update.phone)
    if update.zone_id is not None:
        updates.append("zone_id = ?")
        params.append(update.zone_id)
    if update.status is not None:
        updates.append("status = ?")
        params.append(update.status)
    if update.is_online is not None:
        updates.append("is_online = ?")
        params.append(1 if update.is_online else 0)

    if updates:
        params.append(agent_id)
        cursor.execute(f"UPDATE agents SET {', '.join(updates)} WHERE agent_id = ?", params)
        conn.commit()

    cursor.execute("SELECT * FROM agents WHERE agent_id = ?", (agent_id,))
    updated = dict(cursor.fetchone())
    conn.close()

    return updated


@router.post("/agents/{agent_id}/location")
def update_location(agent_id: int, loc: LocationUpdate):
    conn = get_db()
    cursor = conn.cursor()

    cursor.execute("SELECT * FROM agents WHERE agent_id = ?", (agent_id,))
    if not cursor.fetchone():
        conn.close()
        raise HTTPException(status_code=404, detail="Agent not found")

    cursor.execute(
        "UPDATE agents SET current_lat = ?, current_lng = ? WHERE agent_id = ?",
        (loc.latitude, loc.longitude, agent_id),
    )
    conn.commit()
    conn.close()

    return {"status": "ok", "agent_id": agent_id}


@router.delete("/agents/{agent_id}")
def delete_agent(agent_id: int):
    conn = get_db()
    cursor = conn.cursor()

    cursor.execute("SELECT * FROM agents WHERE agent_id = ?", (agent_id,))
    agent = cursor.fetchone()
    if not agent:
        conn.close()
        raise HTTPException(status_code=404, detail="Agent not found")

    try:
        # Unassign orders and delete routes to prevent FK constraint errors
        cursor.execute("UPDATE orders SET assigned_agent = NULL WHERE assigned_agent = ?", (agent_id,))
        cursor.execute("DELETE FROM routes WHERE agent_id = ?", (agent_id,))

        # Remove the agent first, then the user to avoid FK constraint violation
        cursor.execute("DELETE FROM agents WHERE agent_id = ?", (agent_id,))
        cursor.execute("DELETE FROM users WHERE user_id = ?", (agent["user_id"],))
        conn.commit()
    finally:
        conn.close()

    return {"message": f"Agent {agent_id} deleted successfully"}



@router.post("/agents/{agent_id}/approve")
def approve_agent(agent_id: int):
    """Approve an agent's registration"""
    conn = get_db()
    cursor = conn.cursor()

    cursor.execute("SELECT user_id FROM agents WHERE agent_id = ?", (agent_id,))
    agent = cursor.fetchone()
    if not agent:
        conn.close()
        raise HTTPException(status_code=404, detail="Agent not found")

    cursor.execute("UPDATE users SET is_approved = 1 WHERE user_id = ?", (agent["user_id"],))
    conn.commit()
    conn.close()

    return {"message": f"Agent {agent_id} has been approved and can now login."}


@router.post("/agents/{agent_id}/reject")
def reject_agent(agent_id: int):
    """Reject and remove an agent's registration"""
    conn = get_db()
    cursor = conn.cursor()

    cursor.execute("SELECT user_id FROM agents WHERE agent_id = ?", (agent_id,))
    agent = cursor.fetchone()
    if not agent:
        conn.close()
        raise HTTPException(status_code=404, detail="Agent not found")

    user_id = agent["user_id"]

    # Delete agent and user records
    cursor.execute("DELETE FROM agents WHERE agent_id = ?", (agent_id,))
    cursor.execute("DELETE FROM users WHERE user_id = ?", (user_id,))
    conn.commit()
    conn.close()

    return {"message": f"Agent registration rejected and removed."}


@router.post("/agents/{agent_id}/toggle-online")
def toggle_online_status(agent_id: int):
    """Toggle agent's online/offline status"""
    conn = get_db()
    cursor = conn.cursor()

    cursor.execute("SELECT is_online FROM agents WHERE agent_id = ?", (agent_id,))
    agent = cursor.fetchone()
    if not agent:
        conn.close()
        raise HTTPException(status_code=404, detail="Agent not found")

    new_status = 0 if agent["is_online"] else 1
    cursor.execute("UPDATE agents SET is_online = ? WHERE agent_id = ?", (new_status, agent_id))
    conn.commit()
    conn.close()

    return {"is_online": bool(new_status), "message": f"Agent is now {'online' if new_status else 'offline'}"}
