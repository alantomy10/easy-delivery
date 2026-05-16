import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TextInput, TouchableOpacity,
  RefreshControl, Alert, Modal, ScrollView, KeyboardAvoidingView, Platform
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '../../constants/theme';
import { getOrders, deleteOrder, editOrder, cancelOrder, generateRoute } from '../../services/api';
import { Order } from '../../types';

const FILTERS = ['All', 'Pending', 'Assigned', 'In Transit', 'Delivered', 'Cancelled'];
const filterMap: Record<string, string | undefined> = {
  'All': undefined, 'Pending': 'pending', 'Assigned': 'assigned',
  'In Transit': 'in_transit', 'Delivered': 'delivered', 'Cancelled': 'cancelled',
};

export default function ManagerOrdersScreen({ navigation, route }: any) {
  const initialFilter = route?.params?.initialFilter || 'All';
  const [orders, setOrders] = useState<Order[]>([]);
  const [activeFilter, setActiveFilter] = useState(initialFilter);
  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  // Edit modal state
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try { setOrders(await getOrders({ status: filterMap[activeFilter] })); }
    catch (err) { console.error(err); }
  }, [activeFilter]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { const u = navigation.addListener('focus', load); return u; }, [navigation, load]);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const filtered = orders.filter(o =>
    o.customer_name.toLowerCase().includes(search.toLowerCase()) || String(o.order_id).includes(search)
  );

  const statusStyle = (s: string) => {
    switch (s) {
      case 'delivered': return { bg: COLORS.greenLight, text: COLORS.green600 };
      case 'pending': return { bg: COLORS.amberLight, text: COLORS.amber600 };
      case 'in_transit': return { bg: COLORS.blueLight, text: COLORS.blue500 };
      case 'cancelled': return { bg: '#fef2f2', text: '#ef4444' };
      default: return { bg: COLORS.primaryLight, text: COLORS.primary };
    }
  };

  const openEdit = (order: Order) => {
    setEditingOrder(order);
    setEditName(order.customer_name);
    setEditPhone(order.customer_phone || '');
    setEditAddress(order.address);
    setEditNotes(order.notes || '');
  };

  const handleSaveEdit = async () => {
    if (!editingOrder) return;
    setSaving(true);
    try {
      await editOrder(editingOrder.order_id, {
        customer_name: editName,
        customer_phone: editPhone,
        address: editAddress,
        notes: editNotes,
      });
      setEditingOrder(null);
      await load();
    } catch (e) {
      Alert.alert('Error', 'Failed to update order.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (order: Order) => {
    Alert.alert(
      'Delete Order',
      `Are you sure you want to delete Order #${order.order_id} for ${order.customer_name}? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete', style: 'destructive',
          onPress: async () => {
            try {
              await deleteOrder(order.order_id);
              setOrders(prev => prev.filter(o => o.order_id !== order.order_id));
            } catch {
              Alert.alert('Error', 'Failed to delete order.');
            }
          }
        }
      ]
    );
  };

  const handleCancelOrder = (order: Order) => {
    if (order.status === 'delivered' || order.status === 'cancelled') {
      Alert.alert('Cannot Cancel', `This order is already ${order.status}.`);
      return;
    }

    Alert.alert(
      'Cancel Order',
      `Are you sure you want to cancel Order #${order.order_id}?\n\n${order.assigned_agent ? 'The assigned agent\'s route will be recalculated.' : ''}`,
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Yes, Cancel',
          style: 'destructive',
          onPress: async () => {
            try {
              const result = await cancelOrder(order.order_id);

              // Update local state
              setOrders(prev => prev.map(o =>
                o.order_id === order.order_id ? { ...o, status: 'cancelled' as const, assigned_agent: undefined } : o
              ));

              if (result.needs_route_recalculation && result.agent_id) {
                Alert.alert('Order Cancelled', `Order #${order.order_id} has been cancelled. The agent's route has been cleared and will be recalculated on their next delivery session.`);
              } else {
                Alert.alert('Order Cancelled', `Order #${order.order_id} has been cancelled.`);
              }
            } catch (err: any) {
              Alert.alert('Error', err.message || 'Failed to cancel order.');
            }
          }
        }
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>

      {/* Search */}
      <View style={styles.searchBar}>
        <MaterialIcons name="search" size={18} color={COLORS.slate400} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search orders, customers..."
          placeholderTextColor={COLORS.slate400}
          value={search}
          onChangeText={setSearch}
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch('')}>
            <MaterialIcons name="close" size={18} color={COLORS.slate400} />
          </TouchableOpacity>
        )}
      </View>

      {/* Filter chips */}
      <FlatList
        horizontal
        data={FILTERS}
        keyExtractor={i => i}
        showsHorizontalScrollIndicator={false}
        style={styles.filterList}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.filterChip, activeFilter === item && styles.filterChipActive]}
            onPress={() => setActiveFilter(item)}
          >
            <Text style={[styles.filterText, activeFilter === item && styles.filterTextActive]}>{item}</Text>
          </TouchableOpacity>
        )}
      />

      {/* Orders list */}
      <FlatList
        data={filtered}
        keyExtractor={i => String(i.order_id)}
        contentContainerStyle={{ padding: 16, gap: 12 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <MaterialIcons name="inventory-2" size={40} color={COLORS.slate300} />
            <Text style={styles.emptyText}>No orders found</Text>
          </View>
        }
        renderItem={({ item }) => {
          const sc = statusStyle(item.status);
          return (
            <View style={styles.orderCard}>
              <View style={styles.orderTop}>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 }}>
                    <View style={[styles.statusBadge, { backgroundColor: sc.bg }]}>
                      <Text style={[styles.statusText, { color: sc.text }]}>
                        {item.status.replace('_', ' ').toUpperCase()}
                      </Text>
                    </View>
                    <Text style={styles.orderId}>#{item.order_id}</Text>
                  </View>
                  <Text style={styles.customerName}>{item.customer_name}</Text>
                  <Text style={styles.addressText} numberOfLines={1}>{item.address}</Text>
                </View>
                <Text style={styles.amount}>${item.total_amount.toFixed(2)}</Text>
              </View>

              {/* Action buttons */}
              <View style={styles.actionRow}>
                {item.status !== 'delivered' && (
                  <TouchableOpacity style={styles.editBtn} onPress={() => openEdit(item)}>
                    <MaterialIcons name="edit" size={14} color={COLORS.primary} />
                    <Text style={styles.editBtnText}>Edit</Text>
                  </TouchableOpacity>
                )}
                {item.status !== 'delivered' && item.status !== 'cancelled' && (
                  <TouchableOpacity style={styles.cancelOrderBtn} onPress={() => handleCancelOrder(item)}>
                    <MaterialIcons name="cancel" size={14} color="#f59e0b" />
                    <Text style={styles.cancelOrderBtnText}>Cancel</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDelete(item)}>
                  <MaterialIcons name="delete-outline" size={14} color="#ef4444" />
                  <Text style={styles.deleteBtnText}>Delete</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
      />

      {/* ── Edit Order Modal ── */}
      <Modal visible={!!editingOrder} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ width: '100%' }}>
            <View style={styles.modalSheet}>
              <View style={styles.modalHandle} />
              <Text style={styles.modalTitle}>Edit Order #{editingOrder?.order_id}</Text>

              <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 400 }}>
                <Text style={styles.fieldLabel}>Customer Name</Text>
                <View style={styles.fieldRow}>
                  <MaterialIcons name="person" size={18} color={COLORS.slate400} />
                  <TextInput style={styles.fieldInput} value={editName} onChangeText={setEditName} placeholder="Customer name" placeholderTextColor={COLORS.slate400} />
                </View>

                <Text style={styles.fieldLabel}>Phone</Text>
                <View style={styles.fieldRow}>
                  <MaterialIcons name="call" size={18} color={COLORS.slate400} />
                  <TextInput style={styles.fieldInput} value={editPhone} onChangeText={setEditPhone} placeholder="Phone number" placeholderTextColor={COLORS.slate400} keyboardType="phone-pad" />
                </View>

                <Text style={styles.fieldLabel}>Address</Text>
                <View style={[styles.fieldRow, { alignItems: 'flex-start', paddingTop: 10 }]}>
                  <MaterialIcons name="location-on" size={18} color={COLORS.slate400} style={{ marginTop: 2 }} />
                  <TextInput
                    style={[styles.fieldInput, { height: 72, textAlignVertical: 'top' }]}
                    value={editAddress} onChangeText={setEditAddress}
                    placeholder="Delivery address" placeholderTextColor={COLORS.slate400}
                    multiline
                  />
                </View>

                <Text style={styles.fieldLabel}>Notes</Text>
                <View style={[styles.fieldRow, { alignItems: 'flex-start', paddingTop: 10 }]}>
                  <MaterialIcons name="notes" size={18} color={COLORS.slate400} style={{ marginTop: 2 }} />
                  <TextInput
                    style={[styles.fieldInput, { height: 60, textAlignVertical: 'top' }]}
                    value={editNotes} onChangeText={setEditNotes}
                    placeholder="Optional notes..." placeholderTextColor={COLORS.slate400}
                    multiline
                  />
                </View>
              </ScrollView>

              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setEditingOrder(null)}>
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.saveBtn, saving && { opacity: 0.7 }]} onPress={handleSaveEdit} disabled={saving}>
                  <Text style={styles.saveBtnText}>{saving ? 'Saving...' : 'Save Changes'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.backgroundLight },
  searchBar: {
    flexDirection: 'row', alignItems: 'center', marginHorizontal: 16, marginTop: 12,
    marginBottom: 4, backgroundColor: COLORS.white, borderRadius: 12,
    paddingHorizontal: 12, height: 44, ...SHADOWS.small,
  },
  searchInput: { flex: 1, marginLeft: 8, fontSize: 14, color: COLORS.slate900 },
  filterList: { marginTop: 8, maxHeight: 48 },
  filterChip: { paddingHorizontal: 18, paddingVertical: 8, borderRadius: 20, backgroundColor: COLORS.white },
  filterChipActive: { backgroundColor: COLORS.primary },
  filterText: { fontSize: 13, fontWeight: '600', color: COLORS.slate600 },
  filterTextActive: { color: COLORS.white },
  emptyBox: { alignItems: 'center', paddingTop: 60, gap: 12 },
  emptyText: { fontSize: 14, color: COLORS.slate400 },
  orderCard: { backgroundColor: COLORS.white, padding: 16, borderRadius: 14, ...SHADOWS.small, borderWidth: 1, borderColor: COLORS.slate100 },
  orderTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  orderId: { fontSize: 14, fontWeight: '700', color: COLORS.slate900 },
  customerName: { fontSize: 16, fontWeight: '700', color: COLORS.slate900, marginBottom: 2 },
  addressText: { fontSize: 12, color: COLORS.slate500 },
  amount: { fontSize: 14, fontWeight: '700', color: COLORS.primary },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  statusText: { fontSize: 9, fontWeight: '700', letterSpacing: 0.5 },
  actionRow: { flexDirection: 'row', gap: 10, borderTopWidth: 1, borderTopColor: COLORS.slate100, paddingTop: 10 },
  editBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 36, backgroundColor: COLORS.primaryLight, borderRadius: 8 },
  editBtnText: { fontSize: 13, fontWeight: '700', color: COLORS.primary },
  cancelOrderBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 36, backgroundColor: '#fef3c7', borderRadius: 8 },
  cancelOrderBtnText: { fontSize: 13, fontWeight: '700', color: '#f59e0b' },
  deleteBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 36, backgroundColor: '#fef2f2', borderRadius: 8 },
  deleteBtnText: { fontSize: 13, fontWeight: '700', color: '#ef4444' },
  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: COLORS.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 36 },
  modalHandle: { width: 48, height: 5, backgroundColor: COLORS.slate200, borderRadius: 3, alignSelf: 'center', marginBottom: 20 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: COLORS.slate900, marginBottom: 20 },
  fieldLabel: { fontSize: 12, fontWeight: '600', color: COLORS.slate500, marginBottom: 6, marginLeft: 4, textTransform: 'uppercase', letterSpacing: 0.5 },
  fieldRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.slate50, borderRadius: 12, borderWidth: 1, borderColor: COLORS.slate200, paddingHorizontal: 12, marginBottom: 14 },
  fieldInput: { flex: 1, height: 46, fontSize: 15, color: COLORS.slate900, marginLeft: 8 },
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 8 },
  cancelBtn: { flex: 1, height: 50, backgroundColor: COLORS.slate100, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  cancelBtnText: { fontSize: 15, fontWeight: '700', color: COLORS.slate700 },
  saveBtn: { flex: 2, height: 50, backgroundColor: COLORS.primary, borderRadius: 12, alignItems: 'center', justifyContent: 'center', ...SHADOWS.large },
  saveBtnText: { fontSize: 15, fontWeight: '700', color: COLORS.white },
});
