export interface User {
  user_id: number;
  name: string;
  email: string;
  phone?: string;
  role: 'manager' | 'agent';
  zone_id?: number;
  address?: string;
  gender?: string;
  license_image_url?: string;
  is_approved?: boolean;
}

export interface Agent {
  agent_id: number;
  user_id?: number;
  name: string;
  phone?: string;
  zone_id?: number;
  status: 'active' | 'inactive' | 'on_leave';
  is_online?: boolean;
  current_lat: number;
  current_lng: number;
  profile_image?: string;
  email?: string;
  address?: string;
  gender?: string;
  license_image_url?: string;
  is_approved?: boolean;
}

export interface OrderItem {
  name: string;
  qty: number;
  price: number;
}

export interface Order {
  order_id: number;
  customer_name: string;
  customer_phone?: string;
  address: string;
  latitude: number;
  longitude: number;
  zone_id?: number;
  status: 'pending' | 'assigned' | 'in_transit' | 'delivered' | 'cancelled';
  assigned_agent?: number;
  items: OrderItem[];
  total_amount: number;
  payment_mode?: 'prepaid' | 'cod';
  notes?: string;
  created_at?: string;
  delivered_at?: string;
}

export interface Zone {
  zone_id: number;
  name: string;
  district?: string;
  center_lat: number;
  center_lng: number;
  agent_count: number;
  order_count: number;
  pending_count: number;
}

export interface Route {
  route_id: number;
  agent_id: number;
  stops: Order[];
  total_distance_km: number;
  estimated_time_min: number;
  route_polyline?: string | null;
}

export interface ManagerDashboard {
  total_orders: number;
  delivered: number;
  pending: number;
  in_transit: number;
  assigned: number;
  active_agents: number;
  total_agents: number;
}

export interface AgentDashboard {
  agent: Agent;
  zone_name: string;
  total_orders: number;
  delivered: number;
  pending: number;
}

export interface LoginResponse {
  token: string;
  user_id: number;
  name: string;
  role: 'manager' | 'agent';
  agent_id?: number;
}
