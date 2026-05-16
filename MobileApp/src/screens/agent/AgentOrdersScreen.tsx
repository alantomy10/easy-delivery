import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TextInput, TouchableOpacity, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '../../constants/theme';
import { useAuth } from '../../store/authStore';
import { getOrders } from '../../services/api';
import { Order } from '../../types';

export default function AgentOrdersScreen({ navigation }: any) {
  const { agentId } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const loadOrders = useCallback(async () => {
    if (!agentId) return;
    try {
      const data = await getOrders({ agent_id: agentId });
      setOrders(data);
    } catch (err) { console.log('loadOrders error:', err); }
  }, [agentId]);

  useEffect(() => { loadOrders(); }, [loadOrders]);
  useEffect(() => {
    const unsub = navigation.addListener('focus', loadOrders);
    return unsub;
  }, [navigation, loadOrders]);

  const onRefresh = async () => { setRefreshing(true); await loadOrders(); setRefreshing(false); };

  const filtered = orders.filter(o =>
    o.customer_name.toLowerCase().includes(search.toLowerCase()) ||
    String(o.order_id).includes(search)
  );

  const statusColor = (status: string) => {
    switch (status) {
      case 'delivered': return { bg: COLORS.greenLight, text: COLORS.green600, label: 'Delivered' };
      case 'pending': return { bg: COLORS.primaryLight, text: COLORS.primary, label: 'Pending' };
      case 'in_transit': return { bg: COLORS.blueLight, text: COLORS.blue500, label: 'In Transit' };
      case 'assigned': return { bg: COLORS.amberLight, text: COLORS.amber600, label: 'Assigned' };
      default: return { bg: COLORS.slate200, text: COLORS.slate600, label: status };
    }
  };

  const renderOrder = ({ item }: { item: Order }) => {
    const sc = statusColor(item.status);
    return (
      <TouchableOpacity
        style={[styles.orderCard, item.status === 'delivered' && { opacity: 0.7 }]}
        onPress={() => navigation.navigate('AgentOrderDetails', { orderId: item.order_id })}
      >
        <View style={styles.cardTop}>
          <View style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={[styles.badge, { backgroundColor: sc.bg }]}>
                <Text style={[styles.badgeText, { color: sc.text }]}>{sc.label}</Text>
              </View>
              <Text style={styles.orderId}>Order #{item.order_id}</Text>
            </View>
            <Text style={styles.customerName}>{item.customer_name}</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={styles.amount}>${item.total_amount.toFixed(2)}</Text>
          </View>
        </View>
        {item.status !== 'delivered' && (
          <View style={styles.cardActions}>
            <TouchableOpacity
              style={styles.viewBtn}
              onPress={() => navigation.navigate('AgentOrderDetails', { orderId: item.order_id })}
            >
              <MaterialIcons name="visibility" size={16} color={COLORS.white} />
              <Text style={styles.viewBtnText}>View Details</Text>
            </TouchableOpacity>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Search */}
      <View style={styles.searchBar}>
        <MaterialIcons name="search" size={20} color={COLORS.primary} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search order ID, customer..."
          placeholderTextColor={COLORS.slate400}
          value={search}
          onChangeText={setSearch}
        />
      </View>

      <View style={styles.countRow}>
        <Text style={styles.countLabel}>Your Deliveries</Text>
        <View style={styles.countBadge}>
          <Text style={styles.countText}>{filtered.length} Orders</Text>
        </View>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => String(item.order_id)}
        renderItem={renderOrder}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 16 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.backgroundLight },
  searchBar: {
    flexDirection: 'row', alignItems: 'center', marginHorizontal: 16, marginTop: 12,
    marginBottom: 8, backgroundColor: `${COLORS.primary}0d`, borderRadius: 12,
    paddingHorizontal: 16, height: 48,
  },
  searchInput: { flex: 1, marginLeft: 8, fontSize: 15, color: COLORS.slate900 },
  countRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 8,
  },
  countLabel: { fontSize: 13, fontWeight: '600', color: COLORS.slate500, textTransform: 'uppercase', letterSpacing: 0.5 },
  countBadge: { backgroundColor: COLORS.primaryLight, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12 },
  countText: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
  orderCard: {
    backgroundColor: COLORS.white, padding: 16, borderRadius: 12, marginBottom: 12,
    borderWidth: 1, borderColor: COLORS.slate100, ...SHADOWS.small,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between' },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4 },
  badgeText: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: -0.3 },
  orderId: { fontSize: 16, fontWeight: '700', color: COLORS.slate900 },
  customerName: { fontSize: 14, fontWeight: '500', color: COLORS.slate600 },
  amount: { fontSize: 14, fontWeight: '700', color: COLORS.primary },
  cardActions: { flexDirection: 'row', gap: 12, marginTop: 12 },
  viewBtn: {
    flex: 1, backgroundColor: COLORS.primary, height: 40, borderRadius: 10,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
  },
  viewBtnText: { color: COLORS.white, fontSize: 14, fontWeight: '700' },
});
