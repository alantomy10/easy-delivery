from fastapi import APIRouter, HTTPException
from database import get_db

router = APIRouter(prefix="/api", tags=["dashboard"])


@router.get("/dashboard/manager")
def manager_dashboard():
    conn = get_db()
    cursor = conn.cursor()

    # Total orders
    cursor.execute("SELECT COUNT(*) as count FROM orders")
    total_orders = cursor.fetchone()["count"]

    # Delivered
    cursor.execute("SELECT COUNT(*) as count FROM orders WHERE status = 'delivered'")
    delivered = cursor.fetchone()["count"]

    # Pending
    cursor.execute("SELECT COUNT(*) as count FROM orders WHERE status = 'pending'")
    pending = cursor.fetchone()["count"]

    # In Transit
    cursor.execute("SELECT COUNT(*) as count FROM orders WHERE status = 'in_transit'")
    in_transit = cursor.fetchone()["count"]

    # Assigned
    cursor.execute("SELECT COUNT(*) as count FROM orders WHERE status = 'assigned'")
    assigned = cursor.fetchone()["count"]

    # Active agents (online)
    cursor.execute("SELECT COUNT(*) as count FROM agents WHERE is_online = 1 AND status = 'active'")
    active_agents = cursor.fetchone()["count"]

    # Total agents
    cursor.execute("SELECT COUNT(*) as count FROM agents")
    total_agents = cursor.fetchone()["count"]

    conn.close()

    return {
        "total_orders": total_orders,
        "delivered": delivered,
        "pending": pending,
        "in_transit": in_transit,
        "assigned": assigned,
        "active_agents": active_agents,
        "total_agents": total_agents,
    }


@router.get("/dashboard/agent/{agent_id}")
def agent_dashboard(agent_id: int):
    conn = get_db()
    cursor = conn.cursor()

    # Check agent exists
    cursor.execute("""
        SELECT a.*, u.email, u.address, u.gender, u.license_image_url
        FROM agents a
        LEFT JOIN users u ON a.user_id = u.user_id
        WHERE a.agent_id = ?
    """, (agent_id,))
    agent = cursor.fetchone()
    if not agent:
        conn.close()
        raise HTTPException(status_code=404, detail="Agent not found")

    agent_data = dict(agent)

    # Total assigned orders
    cursor.execute(
        "SELECT COUNT(*) as count FROM orders WHERE assigned_agent = ?",
        (agent_id,),
    )
    total = cursor.fetchone()["count"]

    # Delivered
    cursor.execute(
        "SELECT COUNT(*) as count FROM orders WHERE assigned_agent = ? AND status = 'delivered'",
        (agent_id,),
    )
    delivered = cursor.fetchone()["count"]

    # Pending (pending + assigned + in_transit)
    cursor.execute(
        "SELECT COUNT(*) as count FROM orders WHERE assigned_agent = ? AND status IN ('pending', 'assigned', 'in_transit')",
        (agent_id,),
    )
    pending = cursor.fetchone()["count"]

    # Zone name
    zone_name = "Unassigned"
    if agent_data.get("zone_id"):
        cursor.execute("SELECT name FROM zones WHERE zone_id = ?", (agent_data["zone_id"],))
        zone = cursor.fetchone()
        if zone:
            zone_name = zone["name"]

    conn.close()

    return {
        "agent": agent_data,
        "zone_name": zone_name,
        "total_orders": total,
        "delivered": delivered,
        "pending": pending,
    }
