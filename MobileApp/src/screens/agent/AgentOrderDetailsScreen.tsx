import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '../../constants/theme';
import { getOrder, updateOrder } from '../../services/api';
import { Order } from '../../types';

export default function AgentOrderDetailsScreen({ route, navigation }: any) {
  const { orderId } = route.params;
  const [order, setOrder] = useState<Order | null>(null);

  useEffect(() => {
    getOrder(orderId).then(setOrder).catch(console.error);
  }, [orderId]);

  const handleMarkDelivered = () => {
    Alert.alert('Confirm Delivery', 'Mark this order as delivered?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Yes, Delivered',
        onPress: async () => {
          try {
            await updateOrder(orderId, { status: 'delivered' } as any);
            navigation.navigate('AgentDeliveryComplete', { orderId });
          } catch (err: any) {
            Alert.alert('Error', err.message);
          }
        },
      },
    ]);
  };

  if (!order) {
    return <View style={styles.container}><Text style={{ textAlign: 'center', marginTop: 40 }}>Loading...</Text></View>;
  }

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={{ paddingBottom: 100 }}>
        {/* Customer Section */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Customer Details</Text>
          <View style={styles.customerRow}>
            <View style={styles.avatar}>
              <MaterialIcons name="person" size={28} color={COLORS.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.customerName}>{order.customer_name}</Text>
              {order.customer_phone && <Text style={styles.customerPhone}>{order.customer_phone}</Text>}
            </View>
            <TouchableOpacity style={styles.iconBtn}>
              <MaterialIcons name="call" size={20} color={COLORS.primary} />
            </TouchableOpacity>
          </View>

          {/* Address */}
          <View style={styles.addressRow}>
            <View style={styles.addressIcon}>
              <MaterialIcons name="location-on" size={22} color={COLORS.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.addressLabel}>Delivery Address</Text>
              <Text style={styles.addressText}>{order.address}</Text>
            </View>
          </View>
        </View>

        {/* Order Items */}
        <View style={styles.section}>
          <View style={styles.sectionRow}>
            <Text style={styles.sectionLabel}>Order Summary</Text>
            <View style={styles.itemCountBadge}>
              <Text style={styles.itemCountText}>{order.items?.length || 0} Items</Text>
            </View>
          </View>

          {(order.items || []).map((item: any, i: number) => (
            <View key={i} style={styles.itemRow}>
              <View style={styles.itemQty}>
                <Text style={styles.itemQtyText}>{item.qty}x</Text>
              </View>
              <Text style={styles.itemName}>{item.name}</Text>
              <Text style={styles.itemPrice}>${item.price.toFixed(2)}</Text>
            </View>
          ))}

          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total Payable</Text>
            <Text style={styles.totalAmount}>${order.total_amount.toFixed(2)}</Text>
          </View>
        </View>

        {/* Notes */}
        {order.notes && (
          <View style={styles.noteBox}>
            <MaterialIcons name="info" size={20} color={COLORS.primary} />
            <Text style={styles.noteText}><Text style={{ fontWeight: '700' }}>Note: </Text>{order.notes}</Text>
          </View>
        )}
      </ScrollView>

      {/* Bottom Action */}
      {order.status !== 'delivered' && (
        <View style={styles.bottomAction}>
          <TouchableOpacity style={styles.deliverBtn} onPress={handleMarkDelivered}>
            <MaterialIcons name="check-circle" size={22} color={COLORS.white} />
            <Text style={styles.deliverBtnText}>Mark Delivered</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.backgroundLight },
  section: { padding: 16, borderBottomWidth: 1, borderBottomColor: `${COLORS.primary}0d` },
  sectionLabel: { fontSize: 11, fontWeight: '600', color: COLORS.slate500, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 12 },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  customerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: COLORS.primaryLight, alignItems: 'center', justifyContent: 'center' },
  customerName: { fontSize: 17, fontWeight: '700', color: COLORS.slate900 },
  customerPhone: { fontSize: 13, color: COLORS.slate500, marginTop: 2 },
  iconBtn: { padding: 12, backgroundColor: COLORS.primaryLight, borderRadius: 24 },
  addressRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  addressIcon: { padding: 8, backgroundColor: COLORS.slate100, borderRadius: 8 },
  addressLabel: { fontSize: 12, fontWeight: '500', color: COLORS.slate500 },
  addressText: { fontSize: 15, fontWeight: '600', color: COLORS.slate900, marginTop: 2 },
  itemCountBadge: { backgroundColor: COLORS.primaryLight, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12 },
  itemCountText: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
  itemRow: {
    flexDirection: 'row', alignItems: 'center', padding: 12, backgroundColor: COLORS.slate50,
    borderRadius: 12, marginBottom: 8, borderWidth: 1, borderColor: `${COLORS.primary}0d`,
  },
  itemQty: { width: 40, height: 40, backgroundColor: COLORS.primaryLight, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  itemQtyText: { fontSize: 13, fontWeight: '700', color: COLORS.primary },
  itemName: { flex: 1, fontSize: 15, fontWeight: '600', color: COLORS.slate900 },
  itemPrice: { fontSize: 14, fontWeight: '700', color: COLORS.slate900 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16, paddingTop: 16, borderTopWidth: 1, borderStyle: 'dashed', borderTopColor: `${COLORS.primary}33` },
  totalLabel: { fontSize: 17, fontWeight: '700' },
  totalAmount: { fontSize: 17, fontWeight: '700', color: COLORS.primary },
  noteBox: { flexDirection: 'row', gap: 12, margin: 16, padding: 16, backgroundColor: `${COLORS.primary}0d`, borderRadius: 12, borderWidth: 1, borderColor: `${COLORS.primary}1a` },
  noteText: { flex: 1, fontSize: 13, lineHeight: 20 },
  bottomAction: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 16, backgroundColor: COLORS.backgroundLight, borderTopWidth: 1, borderTopColor: `${COLORS.primary}1a` },
  deliverBtn: {
    backgroundColor: COLORS.primary, height: 56, borderRadius: 12, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: 8, ...SHADOWS.large,
  },
  deliverBtnText: { color: COLORS.white, fontSize: 16, fontWeight: '700' },
});
