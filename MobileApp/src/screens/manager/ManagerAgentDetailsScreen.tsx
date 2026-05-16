import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { decode } from '@googlemaps/polyline-codec';
import { COLORS, SHADOWS } from '../../constants/theme';
import { getAgent, getOrders, getAgentRoute } from '../../services/api';
import { Agent, Order, Route } from '../../types';

export default function ManagerAgentDetailsScreen({ route }: any) {
  const { agent_id } = route.params;
  const [agent, setAgent] = useState<Agent | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [agentRoute, setAgentRoute] = useState<Route | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        // Fetch agent and assigned/in_transit orders
        const agentData = await getAgent(agent_id);
        const [assignedOrders, transitOrders, routeData] = await Promise.all([
          getOrders({ agent_id, status: 'assigned' }),
          getOrders({ agent_id, status: 'in_transit' }),
          getAgentRoute(agent_id).catch(() => null),
        ]);
        
        setAgent(agentData);
        setOrders([...assignedOrders, ...transitOrders]);
        setAgentRoute(routeData);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [agent_id]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  if (!agent) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>Agent not found</Text>
      </View>
    );
  }

  const decodedPolyline = agentRoute?.route_polyline 
    ? decode(agentRoute.route_polyline, 5).map(p => ({ latitude: p[0], longitude: p[1] })) 
    : [];

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Map Header */}
        <View style={styles.mapContainer}>
          <MapView
            style={StyleSheet.absoluteFillObject}
            initialRegion={{
              latitude: agent.current_lat || 9.9312,
              longitude: agent.current_lng || 76.2673,
              latitudeDelta: 0.1,
              longitudeDelta: 0.1,
            }}
          >
            {agent.current_lat ? (
              <Marker
                key="agent-marker"
                coordinate={{ latitude: agent.current_lat, longitude: agent.current_lng }}
                title={agent.name}
                description="Current Location"
                pinColor={agent.is_online ? COLORS.green500 : COLORS.slate400}
              />
            ) : null}
            {orders.map(o => (
              <Marker
                key={`order-marker-${o.order_id}`}
                coordinate={{ latitude: o.latitude, longitude: o.longitude }}
                title={`Order #${o.order_id}`}
                description={o.customer_name}
                pinColor={COLORS.primary}
              />
            ))}
            {decodedPolyline.length > 0 && (
              <Polyline coordinates={decodedPolyline} strokeWidth={4} strokeColor={COLORS.primary} />
            )}
          </MapView>
        </View>

        {/* Agent Profile Details */}
        <View style={styles.profileSection}>
          <View style={styles.avatar}>
            <MaterialIcons name="person" size={40} color={COLORS.primary} />
          </View>
          <Text style={styles.name}>{agent.name}</Text>
          <View style={[styles.statusBadge, { backgroundColor: agent.is_online ? COLORS.greenLight : COLORS.slate200 }]}>
            <Text style={[styles.statusText, { color: agent.is_online ? COLORS.green600 : COLORS.slate600 }]}>
              {agent.is_online ? '● Online' : '● Offline'}
            </Text>
          </View>
          
          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <MaterialIcons name="call" size={18} color={COLORS.slate400} />
              <Text style={styles.infoText}>{agent.phone || 'No phone'}</Text>
            </View>
            <View style={styles.infoRow}>
              <MaterialIcons name="email" size={18} color={COLORS.slate400} />
              <Text style={styles.infoText}>{agent.email || 'No email'}</Text>
            </View>
            <View style={styles.infoRow}>
              <MaterialIcons name="location-on" size={18} color={COLORS.slate400} />
              <Text style={styles.infoText}>{agent.address || 'No address provided'}</Text>
            </View>
          </View>
        </View>

        {/* Assigned Orders List */}
        <View style={styles.ordersSection}>
          <Text style={styles.sectionTitle}>Current Deliveries ({orders.length})</Text>
          {orders.length === 0 ? (
            <Text style={styles.emptyText}>No active deliveries at the moment.</Text>
          ) : (
             orders.map(o => (
               <View key={`card-${o.order_id}`} style={styles.orderCard}>
                 <View style={styles.orderHeader}>
                   <Text style={styles.orderId}>#{o.order_id}</Text>
                   <MaterialIcons name={o.status === 'in_transit' ? 'local-shipping' : 'pending-actions'} size={18} color={COLORS.primary} />
                 </View>
                 <Text style={styles.customerName}>{o.customer_name}</Text>
                 <Text style={styles.customerAddr}>{o.address}</Text>
               </View>
             ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.backgroundLight },
  errorText: { fontSize: 16, color: COLORS.slate500 },
  container: { flex: 1, backgroundColor: COLORS.backgroundLight },
  mapContainer: { height: 280, width: '100%', backgroundColor: COLORS.slate200 },
  profileSection: { alignItems: 'center', marginTop: -40, paddingHorizontal: 16 },
  avatar: { width: 80, height: 80, borderRadius: 40, backgroundColor: COLORS.white, alignItems: 'center', justifyContent: 'center', ...SHADOWS.medium, borderWidth: 4, borderColor: COLORS.backgroundLight },
  name: { fontSize: 22, fontWeight: '700', color: COLORS.slate900, marginTop: 12 },
  statusBadge: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12, marginTop: 8 },
  statusText: { fontSize: 12, fontWeight: '700' },
  infoCard: { width: '100%', backgroundColor: COLORS.white, padding: 16, borderRadius: 16, marginTop: 20, gap: 12, ...SHADOWS.small },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  infoText: { fontSize: 14, color: COLORS.slate600 },
  ordersSection: { padding: 16, marginTop: 8 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: COLORS.slate900, marginBottom: 12 },
  emptyText: { fontSize: 14, color: COLORS.slate500, fontStyle: 'italic' },
  orderCard: { backgroundColor: COLORS.white, padding: 16, borderRadius: 12, marginBottom: 8, ...SHADOWS.small, borderWidth: 1, borderColor: COLORS.slate100 },
  orderHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  orderId: { fontSize: 14, fontWeight: '700', color: COLORS.primary },
  customerName: { fontSize: 16, fontWeight: '600', color: COLORS.slate900 },
  customerAddr: { fontSize: 13, color: COLORS.slate500, marginTop: 4 },
});
