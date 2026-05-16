import json
import math
import time as time_module
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from database import get_db

import os
import requests
from dotenv import load_dotenv
import networkx as nx
import osmnx as ox

load_dotenv()

# Pre-load graph for Kochi, Kerala upon startup to keep API fast
print("Loading road network graph for Kochi, Kerala...")
try:
    G = ox.graph_from_place("Kochi, Kerala, India", network_type="drive")
    G = ox.add_edge_speeds(G)
    G = ox.add_edge_travel_times(G)
    print("Graph loaded successfully.")
except Exception as e:
    print(f"Failed to load graph: {e}")
    G = None

router = APIRouter(prefix="/api", tags=["routes"])


class RouteGenerateRequest(BaseModel):
    agent_id: int
    order_ids: list[int]
    current_lat: float | None = None
    current_lng: float | None = None


class ReoptimizeRequest(BaseModel):
    agent_id: int
    current_lat: float
    current_lng: float


def haversine(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate distance between two GPS points in km."""
    R = 6371  # Earth radius in km
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = (
        math.sin(dlat / 2) ** 2
        + math.cos(math.radians(lat1))
        * math.cos(math.radians(lat2))
        * math.sin(dlon / 2) ** 2
    )
    c = 2 * math.asin(math.sqrt(a))
    return R * c


def dijkstra_tsp(start_lat: float, start_lng: float, points: list[dict], graph):

    if not points or graph is None:
        return _fallback_euclidean(start_lat, start_lng, points)

    unvisited = list(points)
    route = []
    total_time_seconds = 0.0

    try:
        current_node = ox.distance.nearest_nodes(graph, X=start_lng, Y=start_lat)
    except:
        return _fallback_euclidean(start_lat, start_lng, points)

    # Precompute nearest nodes for orders
    for point in unvisited:
        try:
            point["node"] = ox.distance.nearest_nodes(
                graph, X=point["longitude"], Y=point["latitude"]
            )
        except:
            point["node"] = None

    while unvisited:

        # Run Dijkstra once
        travel_times = nx.single_source_dijkstra_path_length(
            graph, current_node, weight="travel_time"
        )

        nearest = None
        nearest_time = float("inf")

        for point in unvisited:
            node = point.get("node")

            if node in travel_times:
                time_val = travel_times[node]

                if time_val < nearest_time:
                    nearest_time = time_val
                    nearest = point
            else:
                fallback_dist = haversine(
                    graph.nodes[current_node]["y"],
                    graph.nodes[current_node]["x"],
                    point["latitude"],
                    point["longitude"],
                )

                fallback_time = (fallback_dist / 30) * 3600

                if fallback_time < nearest_time:
                    nearest_time = fallback_time
                    nearest = point

        if not nearest:
            break

        route.append(nearest)
        total_time_seconds += nearest_time
        current_node = nearest["node"]

        unvisited.remove(nearest)

    return route, total_time_seconds

def _fallback_euclidean(start_lat: float, start_lng: float, points: list[dict]) -> tuple[list[dict], float]:
    unvisited = list(points)
    route = []
    total_distance = 0.0
    current_lat, current_lng = start_lat, start_lng

    while unvisited:
        nearest = None
        nearest_dist = float("inf")

        for point in unvisited:
            dist = haversine(current_lat, current_lng, point["latitude"], point["longitude"])
            if dist < nearest_dist:
                nearest_dist = dist
                nearest = point

        route.append(nearest)
        total_distance += nearest_dist
        current_lat = nearest["latitude"]
        current_lng = nearest["longitude"]
        unvisited.remove(nearest)

    return route, round(total_distance, 2)


@router.post("/routes/generate")
def generate_route(req: RouteGenerateRequest):
    conn = get_db()
    cursor = conn.cursor()

    # Get agent location
    cursor.execute("SELECT * FROM agents WHERE agent_id = ?", (req.agent_id,))
    agent = cursor.fetchone()
    if not agent:
        conn.close()
        raise HTTPException(status_code=404, detail="Agent not found")
        
    # Check if live coordinates were passed; update agent table if so
    start_lat = req.current_lat if req.current_lat is not None else agent["current_lat"]
    start_lng = req.current_lng if req.current_lng is not None else agent["current_lng"]
    
    if req.current_lat is not None and req.current_lng is not None:
        cursor.execute("UPDATE agents SET current_lat = ?, current_lng = ? WHERE agent_id = ?",
                       (start_lat, start_lng, req.agent_id))

    # Get orders
    placeholders = ",".join("?" * len(req.order_ids))
    cursor.execute(f"SELECT * FROM orders WHERE order_id IN ({placeholders})", req.order_ids)
    orders = [dict(row) for row in cursor.fetchall()]

    if not orders:
        conn.close()
        raise HTTPException(status_code=400, detail="No valid orders found")

    # Parse items JSON
    for order in orders:
        if isinstance(order.get("items"), str):
            try:
                order["items"] = json.loads(order["items"])
            except (json.JSONDecodeError, TypeError):
                order["items"] = []

    # Build delivery points
    points = [
        {"order_id": o["order_id"], "latitude": o["latitude"], "longitude": o["longitude"],
         "customer_name": o["customer_name"], "address": o["address"]}
        for o in orders
    ]

    # Optimize route
    # Optimize sequence via Dijkstra graph-search
    optimized, _ = dijkstra_tsp(
        start_lat, start_lng, points, G
    )

    api_key = os.getenv("GOOGLE_MAPS_API_KEY")
    route_polyline = None
    total_time = 0.0
    total_distance = 0.0

    if api_key and api_key != "YOUR_GOOGLE_MAPS_API_KEY_HERE" and optimized:
        origin = f"{start_lat},{start_lng}"
        destination = f"{optimized[-1]['latitude']},{optimized[-1]['longitude']}"
        
        waypoints = ""
        if len(optimized) > 1:
            waypoints = "|".join([f"{p['latitude']},{p['longitude']}" for p in optimized[:-1]])
            
        url = "https://maps.googleapis.com/maps/api/directions/json"
        params = {
            "origin": origin,
            "destination": destination,
            "key": api_key,
            "mode": "driving"
        }
        if waypoints:
            params["waypoints"] = waypoints
            
        try:
            resp = requests.get(url, params=params).json()
            if resp.get("status") == "OK":
                route_data = resp["routes"][0]
                route_polyline = route_data["overview_polyline"]["points"]
                legs = route_data["legs"]
                total_distance = round(sum(leg["distance"]["value"] for leg in legs) / 1000.0, 2)  # km
                total_time = round(sum(leg["duration"]["value"] for leg in legs) / 60.0, 1)  # minutes
        except Exception as e:
            print(f"Maps API Error: {e}")

    # Estimate time if Google didn't provide it
    if route_polyline is None:
        total_time = round((total_distance / 30) * 60 + len(optimized) * 5, 1)  # minutes

    # Save route
    order_sequence = json.dumps([p["order_id"] for p in optimized])
    cursor.execute(
        "INSERT INTO routes (agent_id, order_sequence, total_distance, total_time, route_polyline) VALUES (?, ?, ?, ?, ?)",
        (req.agent_id, order_sequence, total_distance, total_time, route_polyline),
    )
    route_id = cursor.lastrowid

    # Update order statuses to assigned
    for p in optimized:
        cursor.execute(
            "UPDATE orders SET assigned_agent = ?, status = 'assigned' WHERE order_id = ? AND status = 'pending'",
            (req.agent_id, p["order_id"]),
        )

    conn.commit()
    conn.close()

    return {
        "route_id": route_id,
        "agent_id": req.agent_id,
        "stops": optimized,
        "total_distance_km": total_distance,
        "estimated_time_min": total_time,
        "order_sequence": [p["order_id"] for p in optimized],
        "route_polyline": route_polyline,
    }


@router.post("/routes/reoptimize")
def reoptimize_route(req: ReoptimizeRequest):
    """
    Re-optimize the remaining (undelivered) stops for a given agent
    starting from their CURRENT live GPS position.
    Uses Dijkstra TSP for sequencing + Google Directions with live traffic.
    """
    conn = get_db()
    cursor = conn.cursor()

    # Get the agent's most recent route
    cursor.execute(
        "SELECT * FROM routes WHERE agent_id = ? ORDER BY created_at DESC LIMIT 1",
        (req.agent_id,)
    )
    existing_route = cursor.fetchone()
    if not existing_route:
        conn.close()
        raise HTTPException(status_code=404, detail="No existing route found for this agent")

    existing_route = dict(existing_route)
    all_order_ids = json.loads(existing_route["order_sequence"])

    # Get only UNDELIVERED orders
    placeholders = ",".join("?" * len(all_order_ids))
    cursor.execute(
        f"SELECT * FROM orders WHERE order_id IN ({placeholders}) AND status != 'delivered'",
        all_order_ids
    )
    remaining_orders = [dict(row) for row in cursor.fetchall()]

    if not remaining_orders:
        conn.close()
        return {
            "message": "All deliveries completed! Great work!",
            "stops": [],
            "route_polyline": None,
            "estimated_time_min": 0,
            "total_distance_km": 0,
            "order_sequence": [],
        }

    # Parse items
    for order in remaining_orders:
        if isinstance(order.get("items"), str):
            try:
                order["items"] = json.loads(order["items"])
            except (json.JSONDecodeError, TypeError):
                order["items"] = []

    points = [
        {
            "order_id": o["order_id"],
            "latitude": o["latitude"],
            "longitude": o["longitude"],
            "customer_name": o["customer_name"],
            "address": o["address"],
        }
        for o in remaining_orders
    ]

    # Re-run Dijkstra from agent's CURRENT position
    optimized, _ = dijkstra_tsp(req.current_lat, req.current_lng, points, G)

    api_key = os.getenv("GOOGLE_MAPS_API_KEY")
    route_polyline = None
    total_distance = 0.0
    total_time = 0.0

    if api_key and api_key != "YOUR_GOOGLE_MAPS_API_KEY_HERE" and optimized:
        origin = f"{req.current_lat},{req.current_lng}"
        destination = f"{optimized[-1]['latitude']},{optimized[-1]['longitude']}"

        waypoints = ""
        if len(optimized) > 1:
            waypoints = "|".join([f"{p['latitude']},{p['longitude']}" for p in optimized[:-1]])

        # Use departure_time=now for live traffic-aware routing
        traffic_params = {
            "origin": origin,
            "destination": destination,
            "key": api_key,
            "mode": "driving",
            "departure_time": "now",          # <-- Live traffic!
            "traffic_model": "best_guess",
        }
        if waypoints:
            traffic_params["waypoints"] = waypoints

        try:
            resp = requests.get(
                "https://maps.googleapis.com/maps/api/directions/json",
                params=traffic_params
            ).json()
            if resp.get("status") == "OK":
                route_data = resp["routes"][0]
                route_polyline = route_data["overview_polyline"]["points"]
                legs = route_data["legs"]
                total_distance = round(sum(leg["distance"]["value"] for leg in legs) / 1000.0, 2)
                # Use duration_in_traffic when available (requires premium plan)
                total_time = round(
                    sum(
                        leg.get("duration_in_traffic", leg["duration"])["value"]
                        for leg in legs
                    ) / 60.0, 1
                )
            else:
                print(f"[Reoptimize] Directions API status: {resp.get('status')}")
        except Exception as e:
            print(f"[Reoptimize] Maps API error: {e}")

    if route_polyline is None and optimized:
        # Fallback estimate: 30km/h average + 5 min per stop
        total_time = round((sum(
            haversine(
                (optimized[i - 1]['latitude'] if i > 0 else req.current_lat),
                (optimized[i - 1]['longitude'] if i > 0 else req.current_lng),
                optimized[i]['latitude'], optimized[i]['longitude']
            ) for i in range(len(optimized))
        ) / 30) * 60 + len(optimized) * 5, 1)

    # Update the existing route record in DB
    new_sequence = json.dumps([p["order_id"] for p in optimized])
    # Previous route time
    old_time = existing_route["total_time"]

# Improvement threshold (10%)
    threshold = 0.10

    should_update = False

    if old_time == 0:
        should_update = True
    else:
        improvement = (old_time - total_time) / old_time
        if improvement > threshold:
            should_update = True

    if should_update:
        cursor.execute(
            "UPDATE routes SET order_sequence = ?, total_distance = ?, total_time = ?, route_polyline = ? WHERE route_id = ?",
            (new_sequence, total_distance, total_time, route_polyline, existing_route["route_id"])
        )
    else:
        print("Route not updated — improvement too small")
    conn.commit()
    conn.close()

    return {
        "route_id": existing_route["route_id"],
        "agent_id": req.agent_id,
        "stops": optimized,
        "total_distance_km": total_distance,
        "estimated_time_min": total_time,
        "order_sequence": [p["order_id"] for p in optimized],
        "route_polyline": route_polyline,
        "traffic_aware": api_key is not None,
    }


@router.get("/routes/{agent_id}")
def get_agent_route(agent_id: int):
    conn = get_db()
    cursor = conn.cursor()

    cursor.execute(
        "SELECT * FROM routes WHERE agent_id = ? ORDER BY created_at DESC LIMIT 1",
        (agent_id,),
    )
    route = cursor.fetchone()

    if not route:
        conn.close()
        raise HTTPException(status_code=404, detail="No route found for this agent")

    route_dict = dict(route)
    order_ids = json.loads(route_dict["order_sequence"])

    # Get order details in sequence
    stops = []
    for oid in order_ids:
        cursor.execute("SELECT * FROM orders WHERE order_id = ?", (oid,))
        order = cursor.fetchone()
        if order:
            o = dict(order)
            if isinstance(o.get("items"), str):
                try:
                    o["items"] = json.loads(o["items"])
                except (json.JSONDecodeError, TypeError):
                    o["items"] = []
            stops.append(o)

    conn.close()

    return {
        "route_id": route_dict["route_id"],
        "agent_id": route_dict["agent_id"],
        "stops": stops,
        "total_distance_km": route_dict["total_distance"],
        "estimated_time_min": route_dict["total_time"],
        "route_polyline": route_dict.get("route_polyline")
    }
