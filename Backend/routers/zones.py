from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from database import get_db

router = APIRouter(prefix="/api", tags=["zones"])


@router.get("/zones")
def get_zones():
    conn = get_db()
    cursor = conn.cursor()

    cursor.execute("SELECT * FROM zones ORDER BY zone_id")
    zones = []

    for zone in cursor.fetchall():
        zone_dict = dict(zone)

        # Count agents in zone
        cursor.execute(
            "SELECT COUNT(*) as count FROM agents WHERE zone_id = ?",
            (zone["zone_id"],),
        )
        zone_dict["agent_count"] = cursor.fetchone()["count"]

        # Count orders in zone
        cursor.execute(
            "SELECT COUNT(*) as count FROM orders WHERE zone_id = ?",
            (zone["zone_id"],),
        )
        zone_dict["order_count"] = cursor.fetchone()["count"]

        # Count pending orders
        cursor.execute(
            "SELECT COUNT(*) as count FROM orders WHERE zone_id = ? AND status = 'pending'",
            (zone["zone_id"],),
        )
        zone_dict["pending_count"] = cursor.fetchone()["count"]

        zones.append(zone_dict)

    conn.close()
    return zones


class ZoneAssignRequest(BaseModel):
    agent_id: int


@router.post("/zones/{zone_id}/assign-agent")
def assign_zone_to_agent(zone_id: int, payload: ZoneAssignRequest):
    """Assign all pending orders from a zone to a specific agent, and set the agent's zone."""
    conn = get_db()
    cursor = conn.cursor()

    # Verify zone exists
    cursor.execute("SELECT * FROM zones WHERE zone_id = ?", (zone_id,))
    if not cursor.fetchone():
        conn.close()
        raise HTTPException(status_code=404, detail="Zone not found")

    # Verify agent exists
    cursor.execute("SELECT * FROM agents WHERE agent_id = ?", (payload.agent_id,))
    if not cursor.fetchone():
        conn.close()
        raise HTTPException(status_code=404, detail="Agent not found")

    # Assign all pending orders from this zone to the agent
    cursor.execute(
        """UPDATE orders 
           SET assigned_agent = ?, status = 'assigned'
           WHERE zone_id = ? AND status = 'pending'""",
        (payload.agent_id, zone_id)
    )
    assigned_count = cursor.rowcount

    # Update the agent's zone
    cursor.execute(
        "UPDATE agents SET zone_id = ? WHERE agent_id = ?",
        (zone_id, payload.agent_id)
    )

    conn.commit()
    conn.close()

    return {
        "message": f"Zone assigned to agent. {assigned_count} pending orders assigned.",
        "assigned_orders": assigned_count,
        "zone_id": zone_id,
        "agent_id": payload.agent_id
    }
