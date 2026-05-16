import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '../../constants/theme';
import { useAuth } from '../../store/authStore';
import { getManagerDashboard } from '../../services/api';
import { ManagerDashboard as DashboardData } from '../../types';

export default function ManagerDashboardScreen({ navigation }: any) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const { signOut } = useAuth();

  const load = useCallback(async () => {
    try { setData(await getManagerDashboard()); }
    catch (err) { console.error(err); }
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { const u = navigation.addListener('focus', load); return u; }, [navigation, load]);

  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />}
      contentContainerStyle={{ paddingBottom: 32 }}
    >
      {/* Stats Header */}
      <View style={styles.statsSection}>
        <View style={styles.headerRow}>
          <Text style={styles.screenTitle}>Dashboard</Text>
          <TouchableOpacity style={styles.logoutBtn} onPress={() => {
            Alert.alert('Logout', 'Are you sure you want to sign out?', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Logout', style: 'destructive', onPress: signOut }
            ]);
          }}>
            <MaterialIcons name="logout" size={20} color={COLORS.red500} />
            <Text style={styles.logoutText}>Logout</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.statsHeader}>
          <Text style={styles.statsTitle}>Orders Today</Text>
          <View style={styles.updatedBadge}>
            <Text style={styles.updatedText}>Live</Text>
          </View>
        </View>
        <View style={styles.statsGrid}>
          <TouchableOpacity
            style={styles.statCard}
            onPress={() => navigation.navigate('ManagerOrders')}
            activeOpacity={0.7}
          >
            <View style={styles.statIconRow}>
              <View style={[styles.statIcon, { backgroundColor: COLORS.primaryLight }]}>
                <MaterialIcons name="inventory-2" size={20} color={COLORS.primary} />
              </View>
              <Text style={styles.statLabel}>Total Orders</Text>
              <MaterialIcons name="chevron-right" size={20} color={COLORS.slate400} style={{ marginLeft: 'auto' }} />
            </View>
            <Text style={styles.statValue}>{data?.total_orders ?? '-'}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.statCard}
            onPress={() => navigation.navigate('ManagerOrders', { initialFilter: 'Delivered' })}
            activeOpacity={0.7}
          >
            <View style={styles.statIconRow}>
              <View style={[styles.statIcon, { backgroundColor: COLORS.greenLight }]}>
                <MaterialIcons name="check-circle" size={20} color={COLORS.green600} />
              </View>
              <Text style={styles.statLabel}>Delivered</Text>
              <MaterialIcons name="chevron-right" size={20} color={COLORS.slate400} style={{ marginLeft: 'auto' }} />
            </View>
            <Text style={styles.statValue}>{data?.delivered ?? '-'}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.statCard}
            onPress={() => navigation.navigate('ManagerOrders', { initialFilter: 'Pending' })}
            activeOpacity={0.7}
          >
            <View style={styles.statIconRow}>
              <View style={[styles.statIcon, { backgroundColor: COLORS.amberLight }]}>
                <MaterialIcons name="pending-actions" size={20} color={COLORS.amber600} />
              </View>
              <Text style={styles.statLabel}>Pending</Text>
              <MaterialIcons name="chevron-right" size={20} color={COLORS.slate400} style={{ marginLeft: 'auto' }} />
            </View>
            <Text style={styles.statValue}>{data?.pending ?? '-'}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Active Agents Card */}
      <View style={styles.agentCard}>
        <View style={styles.agentCardHeader}>
          <View style={styles.agentIconBox}><MaterialIcons name="group" size={22} color={COLORS.white} /></View>
          <Text style={styles.agentCardLabel}>Active Agents</Text>
        </View>
        <View style={styles.agentCardFooter}>
          <Text style={styles.agentCardValue}>{data?.active_agents ?? '-'}</Text>
          <Text style={styles.agentCardSub}>Out of {data?.total_agents ?? '-'} registered</Text>
        </View>
      </View>

      {/* Quick Actions */}
      <View style={styles.actionsSection}>
        <Text style={styles.actionsTitle}>Quick Actions</Text>
        <View style={styles.actionsRow}>
          <TouchableOpacity style={styles.actionPrimary} onPress={() => navigation.navigate('ManagerCreateOrder')}>
            <MaterialIcons name="add-circle" size={22} color={COLORS.white} />
            <Text style={styles.actionPrimaryText}>Create Order</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionSecondary} onPress={() => navigation.navigate('ManagerRoutePlanner')}>
            <MaterialIcons name="assignment-ind" size={22} color={COLORS.primary} />
            <Text style={styles.actionSecondaryText}>Assign Orders</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.backgroundLight },
  statsSection: { padding: 16 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, marginTop: 8 },
  screenTitle: { fontSize: 24, fontWeight: '800', color: COLORS.slate900 },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: COLORS.white, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: `${COLORS.red500}33` },
  logoutText: { fontSize: 13, fontWeight: '700', color: COLORS.red500 },
  statsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  statsTitle: { fontSize: 16, fontWeight: '700', color: COLORS.slate900 },
  updatedBadge: { backgroundColor: COLORS.primaryLight, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  updatedText: { fontSize: 11, fontWeight: '600', color: COLORS.primary },
  statsGrid: { gap: 12 },
  statCard: {
    backgroundColor: COLORS.white, borderRadius: 12, padding: 20,
    borderWidth: 1, borderColor: `${COLORS.primary}1a`, ...SHADOWS.small,
  },
  statIconRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  statIcon: { padding: 8, borderRadius: 8 },
  statLabel: { fontSize: 13, fontWeight: '500', color: COLORS.slate500 },
  statValue: { fontSize: 32, fontWeight: '700', color: COLORS.slate900, marginTop: 8 },
  agentCard: {
    backgroundColor: COLORS.primary, marginHorizontal: 16, borderRadius: 12,
    padding: 20, ...SHADOWS.large,
  },
  agentCardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  agentIconBox: { backgroundColor: 'rgba(255,255,255,0.2)', padding: 8, borderRadius: 8 },
  agentCardLabel: { fontSize: 15, fontWeight: '500', color: 'rgba(255,255,255,0.9)' },
  agentCardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 12 },
  agentCardValue: { fontSize: 40, fontWeight: '700', color: COLORS.white },
  agentCardSub: { fontSize: 12, color: 'rgba(255,255,255,0.8)', paddingBottom: 4 },
  actionsSection: { padding: 16 },
  actionsTitle: { fontSize: 16, fontWeight: '700', color: COLORS.slate900, marginBottom: 12 },
  actionsRow: { flexDirection: 'row', gap: 12 },
  actionPrimary: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: COLORS.primary, height: 56, borderRadius: 12, ...SHADOWS.large,
  },
  actionPrimaryText: { color: COLORS.white, fontSize: 14, fontWeight: '700' },
  actionSecondary: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: COLORS.white, height: 56, borderRadius: 12,
    borderWidth: 1, borderColor: `${COLORS.primary}4d`,
  },
  actionSecondaryText: { color: COLORS.primary, fontSize: 14, fontWeight: '700' },
});
