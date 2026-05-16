from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel
from database import get_db, get_zone_for_coords
import json

router = APIRouter(prefix="/api", tags=["orders"])


class OrderCreate(BaseModel):
    customer_name: str
    customer_phone: str | None = None
    address: str
    latitude: float = 0.0
    longitude: float = 0.0
    # zone_id is auto-calculated from coordinates — ignored if sent by client
    items: list = []
    total_amount: float = 0.0
    payment_mode: str = "cod"  # 'prepaid' or 'cod'
    notes: str | None = None


class OrderUpdate(BaseModel):
    status: str | None = None
    assigned_agent: int | None = None
    notes: str | None = None
    payment_mode: str | None = None


class OrderBulkAssign(BaseModel):
    agent_id: int
    order_ids: list[int]


def row_to_order(row):
    order = dict(row)
    if isinstance(order.get("items"), str):
        try:
            order["items"] = json.loads(order["items"])
        except (json.JSONDecodeError, TypeError):
            order["items"] = []
    return order


@router.get("/orders")
def get_orders(
    agent_id: int | None = Query(None),
    status: str | None = Query(None),
    zone_id: int | None = Query(None),
    limit: int | None = Query(None),
):
    conn = get_db()
    cursor = conn.cursor()

    query = "SELECT * FROM orders WHERE 1=1"
    params = []

    if agent_id is not None:
        query += " AND assigned_agent = ?"
        params.append(agent_id)
    if status is not None:
        query += " AND status = ?"
        params.append(status)
    if zone_id is not None:
        query += " AND zone_id = ?"
        params.append(zone_id)

    query += " ORDER BY created_at DESC"

    if limit is not None:
        query += " LIMIT ?"
        params.append(limit)

    cursor.execute(query, params)
    orders = [row_to_order(row) for row in cursor.fetchall()]
    conn.close()
    return orders


@router.get("/orders/{order_id}")
def get_order(order_id: int):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM orders WHERE order_id = ?", (order_id,))
    order = cursor.fetchone()
    conn.close()

    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    return row_to_order(order)


@router.post("/orders")
def create_order(order: OrderCreate):
    conn = get_db()
    cursor = conn.cursor()

    # Auto-classify zone from delivery coordinates
    auto_zone_id = get_zone_for_coords(order.latitude, order.longitude)

    cursor.execute(
        """INSERT INTO orders (customer_name, customer_phone, address, latitude, longitude,
           zone_id, items, total_amount, payment_mode, notes)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (
            order.customer_name,
            order.customer_phone,
            order.address,
            order.latitude,
            order.longitude,
            auto_zone_id,
            json.dumps(order.items),
            order.total_amount,
            order.payment_mode,
            order.notes,
        ),
    )

    order_id = cursor.lastrowid
    conn.commit()

    cursor.execute("SELECT * FROM orders WHERE order_id = ?", (order_id,))
    new_order = row_to_order(cursor.fetchone())
    conn.close()

    return new_order


@router.put("/orders/{order_id}")
def update_order(order_id: int, update: OrderUpdate):
    conn = get_db()
    cursor = conn.cursor()

    cursor.execute("SELECT * FROM orders WHERE order_id = ?", (order_id,))
    existing = cursor.fetchone()
    if not existing:
        conn.close()
        raise HTTPException(status_code=404, detail="Order not found")

    updates = []
    params = []

    if update.status is not None:
        updates.append("status = ?")
        params.append(update.status)
        if update.status == "delivered":
            updates.append("delivered_at = CURRENT_TIMESTAMP")
    if update.assigned_agent is not None:
        updates.append("assigned_agent = ?")
        params.append(update.assigned_agent)
        if existing["status"] == "pending":
            updates.append("status = 'assigned'")
    if update.notes is not None:
        updates.append("notes = ?")
        params.append(update.notes)

    if updates:
        params.append(order_id)
        query = f"UPDATE orders SET {', '.join(updates)} WHERE order_id = ?"
        cursor.execute(query, params)
        conn.commit()

    cursor.execute("SELECT * FROM orders WHERE order_id = ?", (order_id,))
    updated = row_to_order(cursor.fetchone())
    conn.close()

    return updated


@router.post("/orders/bulk-assign")
def bulk_assign_orders(payload: OrderBulkAssign):
    if not payload.order_ids:
        raise HTTPException(status_code=400, detail="No orders provided for assignment")

    conn = get_db()
    cursor = conn.cursor()

    # Verify agent exists
    cursor.execute("SELECT * FROM agents WHERE agent_id = ?", (payload.agent_id,))
    agent = cursor.fetchone()
    if not agent:
        conn.close()
        raise HTTPException(status_code=404, detail="Agent not found")

    placeholders = ",".join("?" * len(payload.order_ids))
    params = [payload.agent_id] + payload.order_ids

    cursor.execute(
        f"UPDATE orders SET assigned_agent = ?, status = 'assigned' WHERE order_id IN ({placeholders}) AND status = 'pending'",
        params,
    )
    conn.commit()
    conn.close()

    return {"message": f"Successfully assigned {cursor.rowcount} orders to agent {payload.agent_id}"}


@router.delete("/orders/{order_id}")
def delete_order(order_id: int):
    conn = get_db()
    cursor = conn.cursor()

    cursor.execute("SELECT * FROM orders WHERE order_id = ?", (order_id,))
    if not cursor.fetchone():
        conn.close()
        raise HTTPException(status_code=404, detail="Order not found")

    cursor.execute("DELETE FROM orders WHERE order_id = ?", (order_id,))
    conn.commit()
    conn.close()

    return {"message": f"Order {order_id} deleted successfully"}


@router.post("/orders/{order_id}/cancel")
def cancel_order(order_id: int):
    """Cancel an order and trigger route recalculation for the assigned agent"""
    conn = get_db()
    cursor = conn.cursor()

    cursor.execute("SELECT * FROM orders WHERE order_id = ?", (order_id,))
    order = cursor.fetchone()
    if not order:
        conn.close()
        raise HTTPException(status_code=404, detail="Order not found")

    if order["status"] == "delivered":
        conn.close()
        raise HTTPException(status_code=400, detail="Cannot cancel a delivered order")

    if order["status"] == "cancelled":
        conn.close()
        raise HTTPException(status_code=400, detail="Order is already cancelled")

    assigned_agent = order["assigned_agent"]

    # Cancel the order
    cursor.execute(
        "UPDATE orders SET status = 'cancelled', assigned_agent = NULL WHERE order_id = ?",
        (order_id,)
    )
    conn.commit()

    # If the order was assigned to an agent, recalculate their route
    needs_recalculation = assigned_agent is not None
    if needs_recalculation:
        # Get remaining assigned orders for this agent
        cursor.execute(
            "SELECT order_id FROM orders WHERE assigned_agent = ? AND status IN ('assigned', 'in_transit')",
            (assigned_agent,)
        )
        remaining_orders = [row["order_id"] for row in cursor.fetchall()]

        # Delete the old route
        cursor.execute("DELETE FROM routes WHERE agent_id = ?", (assigned_agent,))
        conn.commit()

    conn.close()

    return {
        "message": f"Order {order_id} has been cancelled",
        "needs_route_recalculation": needs_recalculation,
        "agent_id": assigned_agent
    }
