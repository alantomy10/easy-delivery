import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, Switch, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '../../constants/theme';
import { useAuth } from '../../store/authStore';
import * as Location from 'expo-location';
import { getAgentDashboard, getOrders, generateRoute, toggleAgentOnline, getAgent } from '../../services/api';
import { AgentDashboard as DashboardData, Order } from '../../types';

export default function AgentDashboardScreen({ navigation }: any) {
  const { userName, agentId } = useAuth();
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [recentOrders, setRecentOrders] = useState<Order[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [isOnline, setIsOnline] = useState(false);
  const [togglingOnline, setTogglingOnline] = useState(false);

  const loadData = useCallback(async () => {
    if (!agentId) return;
    try {
      // Get agent's online status
      const agentData = await getAgent(agentId);
      setIsOnline(!!agentData.is_online);

      // Automatically generate route for newly assigned orders
      const assignedOrders = await getOrders({ agent_id: agentId, status: 'assigned' });
      if (assignedOrders && assignedOrders.length > 0) {
        const orderIds = assignedOrders.map(o => o.order_id);

        let currentLat: number | undefined;
        let currentLng: number | undefined;

        try {
          const { status } = await Location.requestForegroundPermissionsAsync();
          if (status === 'granted') {
            const location = await Location.getCurrentPositionAsync({});
            currentLat = location.coords.latitude;
            currentLng = location.coords.longitude;
          } else {
            console.log('Location permission denied, defaulting to backend origin');
          }
        } catch (locationErr) {
          console.log('Error fetching location:', locationErr);
        }

        try {
          await generateRoute(agentId, orderIds, currentLat, currentLng);
        } catch (e) {
          console.error('Auto route generation error:', e);
        }
      }

      const [dash, orders] = await Promise.all([
        getAgentDashboard(agentId),
        getOrders({ agent_id: agentId, limit: 3 }),
      ]);
      setDashboard(dash);
      setRecentOrders(orders);
    } catch (err) {
      console.error('Dashboard load error:', err);
    }
  }, [agentId]);

  useEffect(() => { loadData(); }, [loadData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const handleToggleOnline = async () => {
    if (!agentId || togglingOnline) return;

    setTogglingOnline(true);
    try {
      const result = await toggleAgentOnline(agentId);
      setIsOnline(result.is_online);
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to update status');
    } finally {
      setTogglingOnline(false);
    }
  };

  const statusColor = (status: string) => {
    switch (status) {
      case 'delivered': return { bg: COLORS.greenLight, text: COLORS.green600 };
      case 'pending': return { bg: COLORS.amberLight, text: COLORS.amber600 };
      case 'in_transit': return { bg: COLORS.blueLight, text: COLORS.blue500 };
      default: return { bg: COLORS.primaryLight, text: COLORS.primary };
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />}
        contentContainerStyle={{ paddingBottom: 16 }}
      >
        {/* Greeting and Online Toggle */}
        <View style={styles.greeting}>
          <View style={styles.greetingLeft}>
            <Text style={styles.greetingText}>Hello, {userName?.split(' ')[0] || 'Agent'}</Text>
            <View style={styles.zoneRow}>
              <MaterialIcons name="location-on" size={14} color={COLORS.slate500} />
              <Text style={styles.zoneText}>Zone: {dashboard?.zone_name || 'Loading...'}</Text>
            </View>
          </View>
          <TouchableOpacity
            style={[styles.onlineToggle, isOnline && styles.onlineToggleActive]}
            onPress={handleToggleOnline}
            disabled={togglingOnline}
            activeOpacity={0.7}
          >
            <View style={[styles.onlineIndicator, isOnline && styles.onlineIndicatorActive]} />
            <Text style={[styles.onlineText, isOnline && styles.onlineTextActive]}>
              {togglingOnline ? '...' : isOnline ? 'Online' : 'Offline'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Stats */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Total</Text>
            <Text style={styles.statValue}>{dashboard?.total_orders ?? '-'}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Delivered</Text>
            <Text style={[styles.statValue, { color: COLORS.primary }]}>{dashboard?.delivered ?? '-'}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Pending</Text>
            <Text style={styles.statValue}>{dashboard?.pending ?? '-'}</Text>
          </View>
        </View>

        {/* Start Button */}
        <TouchableOpacity style={styles.startButton} onPress={() => navigation.navigate('AgentRoute')}>
          <MaterialIcons name="local-shipping" size={22} color={COLORS.white} />
          <Text style={styles.startButtonText}>Start Delivery Session</Text>
        </TouchableOpacity>


        {/* Recent Orders */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent Orders</Text>
          <TouchableOpacity onPress={() => navigation.navigate('AgentOrders')}>
            <Text style={styles.viewAllLink}>View All</Text>
          </TouchableOpacity>
        </View>

        {recentOrders.map((order) => {
          const colors = statusColor(order.status);
          return (
            <TouchableOpacity
              key={order.order_id}
              style={styles.orderCard}
              onPress={() => order.status !== 'delivered' && navigation.navigate('AgentOrderDetails', { orderId: order.order_id })}
            >
              <View style={styles.orderLeft}>
                <View style={[styles.orderIcon, { backgroundColor: colors.bg }]}>
                  <MaterialIcons
                    name={order.status === 'delivered' ? 'check-circle' : 'schedule'}
                    size={22}
                    color={colors.text}
                  />
                </View>
                <View>
                  <Text style={styles.orderId}>Order #{order.order_id}</Text>
                  <Text style={styles.orderSub}>{order.customer_name}</Text>
                </View>
              </View>
              <View style={[styles.statusBadge, { backgroundColor: colors.bg }]}>
                <Text style={[styles.statusText, { color: colors.text }]}>{order.status.toUpperCase()}</Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.backgroundLight },
  greeting: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 },
  greetingLeft: { flex: 1 },
  greetingText: { fontSize: 28, fontWeight: '700', color: COLORS.slate900 },
  zoneRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  zoneText: { fontSize: 13, fontWeight: '500', color: COLORS.slate500 },
  onlineToggle: {
    flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 10,
    backgroundColor: COLORS.slate100, borderRadius: 20, borderWidth: 1.5, borderColor: COLORS.slate200,
  },
  onlineToggleActive: { backgroundColor: '#dcfce7', borderColor: COLORS.green600 },
  onlineIndicator: { width: 10, height: 10, borderRadius: 5, backgroundColor: COLORS.slate400 },
  onlineIndicatorActive: { backgroundColor: COLORS.green600 },
  onlineText: { fontSize: 13, fontWeight: '700', color: COLORS.slate500 },
  onlineTextActive: { color: COLORS.green600 },
  statsRow: { flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  statCard: {
    flex: 1, backgroundColor: COLORS.white, borderRadius: 12, padding: 16,
    borderWidth: 1, borderColor: `${COLORS.primary}1a`, ...SHADOWS.small,
  },
  statLabel: { fontSize: 12, fontWeight: '500', color: COLORS.slate500 },
  statValue: { fontSize: 24, fontWeight: '700', color: COLORS.slate900, marginTop: 4 },
  startButton: {
    backgroundColor: COLORS.primary, marginHorizontal: 16, marginVertical: 8,
    height: 56, borderRadius: 12, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: 8, ...SHADOWS.large,
  },
  startButtonText: { color: COLORS.white, fontSize: 16, fontWeight: '700' },
  sectionHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 16, paddingTop: 16, paddingBottom: 12,
  },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: COLORS.slate900 },
  viewAllLink: { fontSize: 13, fontWeight: '500', color: COLORS.primary },
  orderCard: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: COLORS.white, marginHorizontal: 16, marginBottom: 8,
    padding: 16, borderRadius: 12, borderWidth: 1, borderColor: `${COLORS.primary}0d`,
  },
  orderLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  orderIcon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  orderId: { fontSize: 14, fontWeight: '700', color: COLORS.slate900 },
  orderSub: { fontSize: 12, color: COLORS.slate500, marginTop: 2 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  statusText: { fontSize: 9, fontWeight: '700', letterSpacing: 0.5 },
});
