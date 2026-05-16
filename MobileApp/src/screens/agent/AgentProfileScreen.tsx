import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '../../constants/theme';
import { useAuth } from '../../store/authStore';
import { getAgent, getAgentDashboard } from '../../services/api';
import { Agent, AgentDashboard } from '../../types';

export default function AgentProfileScreen({ navigation }: any) {
  const { userName, agentId, signOut } = useAuth();
  const insets = useSafeAreaInsets();
  const [agent, setAgent] = useState<Agent | null>(null);
  const [dashboard, setDashboard] = useState<AgentDashboard | null>(null);

  useEffect(() => {
    if (!agentId) return;
    getAgent(agentId).then(setAgent).catch(console.error);
    getAgentDashboard(agentId).then(setDashboard).catch(console.error);
  }, [agentId]);

  const handleLogout = async () => {
    await signOut();
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 32 }}>
      {/* Profile Hero */}
      <View style={[styles.hero, { paddingTop: insets.top + 24 }]}>
        <View style={styles.avatarCircle}>
          <MaterialIcons name="person" size={48} color={COLORS.primary} />
        </View>
        <Text style={styles.name}>{userName}</Text>
        <Text style={styles.role}>Delivery Agent</Text>
        <Text style={styles.agentId}>ID: AGT-{agentId}</Text>
      </View>

      {/* Performance Stats */}
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Today's Performance</Text>
        <View style={styles.statsRow}>
          <View style={[styles.statCard, { backgroundColor: `${COLORS.primary}0d`, borderColor: `${COLORS.primary}1a` }]}>
            <Text style={[styles.statValue, { color: COLORS.primary }]}>{String(dashboard?.delivered ?? 0).padStart(2, '0')}</Text>
            <Text style={styles.statLabel}>Completed</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: COLORS.slate100 }]}>
            <Text style={styles.statValue}>{String(dashboard?.pending ?? 0).padStart(2, '0')}</Text>
            <Text style={styles.statLabel}>Pending</Text>
          </View>
        </View>
      </View>

      {/* Personal Info */}
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Personal Information</Text>
        <View style={styles.infoCard}>
          <View style={styles.infoIcon}>
            <MaterialIcons name="email" size={20} color={COLORS.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.infoLabel}>Email</Text>
            <Text style={styles.infoValue}>{agent?.email || 'N/A'}</Text>
          </View>
        </View>
        <View style={styles.infoCard}>
          <View style={styles.infoIcon}>
            <MaterialIcons name="call" size={20} color={COLORS.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.infoLabel}>Phone Number</Text>
            <Text style={styles.infoValue}>{agent?.phone || 'N/A'}</Text>
          </View>
        </View>
        <View style={styles.infoCard}>
          <View style={styles.infoIcon}>
            <MaterialIcons name="location-city" size={20} color={COLORS.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.infoLabel}>Address</Text>
            <Text style={styles.infoValue}>{agent?.address || 'N/A'}</Text>
          </View>
        </View>
        <View style={styles.infoCard}>
          <View style={styles.infoIcon}>
            <MaterialIcons name="person" size={20} color={COLORS.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.infoLabel}>Gender</Text>
            <Text style={styles.infoValue}>{agent?.gender ? agent.gender.charAt(0).toUpperCase() + agent.gender.slice(1) : 'N/A'}</Text>
          </View>
        </View>
        <View style={styles.infoCard}>
          <View style={styles.infoIcon}>
            <MaterialIcons name="location-on" size={20} color={COLORS.primary} />
          </View>
          <View>
            <Text style={styles.infoLabel}>Assigned Zone</Text>
            <Text style={styles.infoValue}>{dashboard?.zone_name || 'N/A'}</Text>
          </View>
        </View>
        <View style={styles.infoCard}>
          <View style={styles.infoIcon}>
            <MaterialIcons name="verified-user" size={20} color={COLORS.primary} />
          </View>
          <View>
            <Text style={styles.infoLabel}>Status</Text>
            <Text style={styles.infoValue}>{agent?.status || 'N/A'}</Text>
          </View>
        </View>
      </View>

      {/* Logout */}
      <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
        <MaterialIcons name="logout" size={20} color={COLORS.slate700} />
        <Text style={styles.logoutText}>Logout</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.backgroundLight },
  hero: { alignItems: 'center', paddingVertical: 32 },
  avatarCircle: {
    width: 96, height: 96, borderRadius: 48, backgroundColor: COLORS.primaryLight,
    alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: `${COLORS.primary}33`,
  },
  name: { fontSize: 24, fontWeight: '700', color: COLORS.slate900, marginTop: 16 },
  role: { fontSize: 14, fontWeight: '500', color: COLORS.primary, marginTop: 4 },
  agentId: { fontSize: 13, color: COLORS.slate500, marginTop: 2 },
  section: { paddingHorizontal: 16, marginBottom: 16 },
  sectionLabel: { fontSize: 11, fontWeight: '700', color: COLORS.slate500, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 12 },
  statsRow: { flexDirection: 'row', gap: 16 },
  statCard: {
    flex: 1, borderRadius: 12, padding: 20, alignItems: 'center',
    borderWidth: 1, borderColor: COLORS.slate200,
  },
  statValue: { fontSize: 28, fontWeight: '700', color: COLORS.slate900 },
  statLabel: { fontSize: 12, fontWeight: '500', color: COLORS.slate600, marginTop: 4 },
  infoCard: {
    flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: COLORS.white,
    paddingHorizontal: 16, paddingVertical: 14, borderRadius: 12, marginBottom: 4,
    borderWidth: 1, borderColor: `${COLORS.primary}0d`,
  },
  infoIcon: { width: 40, height: 40, borderRadius: 10, backgroundColor: COLORS.primaryLight, alignItems: 'center', justifyContent: 'center' },
  infoLabel: { fontSize: 11, color: COLORS.slate500 },
  infoValue: { fontSize: 15, fontWeight: '600', color: COLORS.slate900 },
  logoutBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    marginHorizontal: 16, marginTop: 16, height: 52, borderRadius: 12,
    backgroundColor: COLORS.slate200,
  },
  logoutText: { fontSize: 15, fontWeight: '700', color: COLORS.slate700 },
});
