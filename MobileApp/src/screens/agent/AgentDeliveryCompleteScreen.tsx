import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '../../constants/theme';

export default function AgentDeliveryCompleteScreen({ route, navigation }: any) {
  const { orderId } = route.params;

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        {/* Success Icon */}
        <View style={styles.iconCircle}>
          <MaterialIcons name="check-circle" size={80} color={COLORS.green500} />
        </View>

        <Text style={styles.title}>Delivery Completed! 🎉</Text>
        <Text style={styles.subtitle}>Order #{orderId} has been marked as delivered successfully.</Text>

        {/* Info Card */}
        <View style={styles.infoCard}>
          <View style={styles.infoRow}>
            <MaterialIcons name="receipt" size={20} color={COLORS.primary} />
            <Text style={styles.infoText}>Order #{orderId}</Text>
          </View>
          <View style={styles.infoRow}>
            <MaterialIcons name="access-time" size={20} color={COLORS.primary} />
            <Text style={styles.infoText}>Delivered just now</Text>
          </View>
          <View style={styles.infoRow}>
            <MaterialIcons name="location-on" size={20} color={COLORS.primary} />
            <Text style={styles.infoText}>Location verified</Text>
          </View>
        </View>
      </View>

      {/* Bottom Actions */}
      <View style={styles.bottomActions}>
        <TouchableOpacity style={styles.primaryBtn} onPress={() => navigation.navigate('AgentTabs', { screen: 'AgentDashboard' })}>
          <Text style={styles.primaryBtnText}>Back to Dashboard</Text>
          <MaterialIcons name="arrow-forward" size={20} color={COLORS.white} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.secondaryBtn} onPress={() => navigation.navigate('AgentTabs', { screen: 'AgentOrders' })}>
          <Text style={styles.secondaryBtnText}>View More Orders</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.backgroundLight },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  iconCircle: { marginBottom: 24 },
  title: { fontSize: 26, fontWeight: '700', color: COLORS.slate900, textAlign: 'center' },
  subtitle: { fontSize: 15, color: COLORS.slate500, textAlign: 'center', marginTop: 8, lineHeight: 22 },
  infoCard: {
    marginTop: 32, width: '100%', backgroundColor: COLORS.white, borderRadius: 16,
    padding: 20, gap: 16, ...SHADOWS.medium,
  },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  infoText: { fontSize: 15, fontWeight: '500', color: COLORS.slate700 },
  bottomActions: { padding: 16, gap: 12 },
  primaryBtn: {
    backgroundColor: COLORS.primary, height: 56, borderRadius: 14, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: 8, ...SHADOWS.large,
  },
  primaryBtnText: { color: COLORS.white, fontSize: 16, fontWeight: '700' },
  secondaryBtn: { height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  secondaryBtnText: { color: COLORS.primary, fontSize: 15, fontWeight: '600' },
});
