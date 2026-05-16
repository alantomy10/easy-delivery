import { LoginResponse, Order, Agent, Zone, Route, ManagerDashboard, AgentDashboard } from '../types';

import { Platform } from 'react-native';

const BASE_URL =
  process.env.EXPO_PUBLIC_API_URL ??         // Auto-set by Backend/start.py via MobileApp/.env
  (Platform.OS === 'web'
    ? 'http://localhost:8000/api'             // Web browser fallback
    : 'https://easydelivery-backend.loca.lt/api'); // Hard fallback if .env missing


let authToken: string | null = null;

export function setToken(token: string | null) {
  authToken = token;
}

export function getToken(): string | null {
  return authToken;
}

export async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Bypass-Tunnel-Reminder': 'true', // Bypasses LocalTunnel's anti-phishing warning page
    'ngrok-skip-browser-warning': 'true', // Bypasses Ngrok's anti-phishing warning page
    ...(options.headers as Record<string, string>),
  };

  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new Error('Cannot reach the server. Check your internet connection or try again.');
  }

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: `Server error (${response.status})` }));
    throw new Error(error.detail || `HTTP ${response.status}`);
  }

  return response.json();
}

// Auth
export async function login(email: string, password: string): Promise<LoginResponse> {
  console.log(`[API] Attempting login to ${BASE_URL}/login with email: ${email}`);
  try {
    const res = await request<LoginResponse>('/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    console.log('[API] Login successful! Received token length:', res.token.length);
    return res;
  } catch (err: any) {
    console.error('[API] Login Failed! Error details:', err);
    throw err;
  }
}

// Orders
export async function getOrders(params?: {
  agent_id?: number;
  status?: string;
  zone_id?: number;
  limit?: number;
}): Promise<Order[]> {
  const searchParams = new URLSearchParams();
  if (params?.agent_id) searchParams.set('agent_id', String(params.agent_id));
  if (params?.status) searchParams.set('status', params.status);
  if (params?.zone_id) searchParams.set('zone_id', String(params.zone_id));
  if (params?.limit) searchParams.set('limit', String(params.limit));

  const query = searchParams.toString();
  return request<Order[]>(`/orders${query ? `?${query}` : ''}`);
}

export async function getOrder(orderId: number): Promise<Order> {
  return request<Order>(`/orders/${orderId}`);
}

export async function createOrder(order: Partial<Order>): Promise<Order> {
  return request<Order>('/orders', {
    method: 'POST',
    body: JSON.stringify(order),
  });
}

export async function updateOrder(orderId: number, update: Partial<Order>): Promise<Order> {
  return request<Order>(`/orders/${orderId}`, {
    method: 'PUT',
    body: JSON.stringify(update),
  });
}

// Agents
export async function getAgents(status?: string): Promise<Agent[]> {
  const query = status ? `?status=${status}` : '';
  return request<Agent[]>(`/agents${query}`);
}

export async function getAgent(agentId: number): Promise<Agent> {
  return request<Agent>(`/agents/${agentId}`);
}

export async function createAgent(agent: Partial<Agent> & { email?: string; password?: string }): Promise<Agent> {
  return request<Agent>('/agents', {
    method: 'POST',
    body: JSON.stringify(agent),
  });
}

export async function updateAgent(agentId: number, update: Partial<Agent>): Promise<Agent> {
  return request<Agent>(`/agents/${agentId}`, {
    method: 'PUT',
    body: JSON.stringify(update),
  });
}

export async function updateAgentLocation(agentId: number, lat: number, lng: number) {
  return request(`/agents/${agentId}/location`, {
    method: 'POST',
    body: JSON.stringify({ latitude: lat, longitude: lng }),
  });
}

// Zones
export async function getZones(): Promise<Zone[]> {
  return request<Zone[]>('/zones');
}

// Routes
export async function generateRoute(agentId: number, orderIds: number[], currentLat?: number, currentLng?: number): Promise<Route & { order_sequence: number[] }> {
  return request('/routes/generate', {
    method: 'POST',
    body: JSON.stringify({ 
      agent_id: agentId, 
      order_ids: orderIds,
      current_lat: currentLat,
      current_lng: currentLng
    }),
  });
}

export async function getAgentRoute(agentId: number): Promise<Route> {
  return request<Route>(`/routes/${agentId}`);
}

export async function reoptimizeRoute(agentId: number, currentLat: number, currentLng: number): Promise<Route & { traffic_aware?: boolean }> {
  return request('/routes/reoptimize', {
    method: 'POST',
    body: JSON.stringify({ agent_id: agentId, current_lat: currentLat, current_lng: currentLng }),
  });
}

export async function deleteOrder(orderId: number): Promise<{ message: string }> {
  return request(`/orders/${orderId}`, { method: 'DELETE' });
}

export async function editOrder(orderId: number, data: { customer_name?: string; customer_phone?: string; address?: string; notes?: string }): Promise<Order> {
  return request(`/orders/${orderId}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function bulkAssignOrders(agentId: number, orderIds: number[]): Promise<{ message: string }> {
  return request('/orders/bulk-assign', {
    method: 'POST',
    body: JSON.stringify({ agent_id: agentId, order_ids: orderIds }),
  });
}

export async function deleteAgent(agentId: number): Promise<{ message: string }> {
  return request(`/agents/${agentId}`, { method: 'DELETE' });
}

// Dashboard
export async function getManagerDashboard(): Promise<ManagerDashboard> {
  return request<ManagerDashboard>('/dashboard/manager');
}

export async function getAgentDashboard(agentId: number): Promise<AgentDashboard> {
  return request<AgentDashboard>(`/dashboard/agent/${agentId}`);
}

// Agent Approval
export async function getPendingAgents(): Promise<Agent[]> {
  return request<Agent[]>('/agents/pending-approval');
}

export async function approveAgent(agentId: number): Promise<{ message: string }> {
  return request(`/agents/${agentId}/approve`, { method: 'POST' });
}

export async function rejectAgent(agentId: number): Promise<{ message: string }> {
  return request(`/agents/${agentId}/reject`, { method: 'POST' });
}

// Agent Online Status
export async function toggleAgentOnline(agentId: number): Promise<{ is_online: boolean; message: string }> {
  return request(`/agents/${agentId}/toggle-online`, { method: 'POST' });
}

// Cancel Order
export async function cancelOrder(orderId: number): Promise<{ message: string; needs_route_recalculation: boolean; agent_id: number | null }> {
  return request(`/orders/${orderId}/cancel`, { method: 'POST' });
}

// Zone Assignment
export async function assignZoneToAgent(zoneId: number, agentId: number): Promise<{ message: string; assigned_orders: number }> {
  return request(`/zones/${zoneId}/assign-agent`, {
    method: 'POST',
    body: JSON.stringify({ agent_id: agentId }),
  });
}
