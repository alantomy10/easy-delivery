import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, ActivityIndicator, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '../../constants/theme';
import { getZones, getAgents, assignZoneToAgent } from '../../services/api';
import { Zone, Agent } from '../../types';

const ZONE_ICONS: Record<string, keyof typeof MaterialIcons.glyphMap> = {
  'Vyttila North': 'arrow-upward',
  'Vyttila South': 'arrow-downward',
  'Vyttila East':  'arrow-forward',
  'Vyttila West':  'arrow-back',
};

const ZONE_COLORS: Record<string, string> = {
  'Vyttila North': '#3b82f6',
  'Vyttila South': '#ef4444',
  'Vyttila East':  '#f59e0b',
  'Vyttila West':  '#10b981',
};

export default function ManagerRoutePlannerScreen({ navigation }: any) {
  const [zones, setZones] = useState<Zone[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [selectedZone, setSelectedZone] = useState<number | null>(null);
  const [selectedAgent, setSelectedAgent] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [assigning, setAssigning] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [zonesData, agentsData] = await Promise.all([
        getZones(),
        getAgents(),
      ]);
      setZones(zonesData);
      setAgents(agentsData);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const selectedZoneData = zones.find(z => z.zone_id === selectedZone);
  const onlineAgents = agents.filter(a => a.is_online);
  const offlineAgents = agents.filter(a => !a.is_online);

  const handleAssign = async () => {
    if (!selectedZone) { Alert.alert('Select Zone', 'Please select a zone to assign.'); return; }
    if (!selectedAgent) { Alert.alert('Select Agent', 'Please select an agent.'); return; }

    const zone = zones.find(z => z.zone_id === selectedZone);
    const agent = agents.find(a => a.agent_id === selectedAgent);

    if (!zone || !agent) return;

    if (zone.pending_count === 0) {
      Alert.alert('No Pending Orders', `${zone.name} has no pending orders to assign.`);
      return;
    }

    Alert.alert(
      'Confirm Assignment',
      `Assign ${zone.pending_count} pending order(s) from ${zone.name} to ${agent.name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Assign',
          onPress: async () => {
            setAssigning(true);
            try {
              const result = await assignZoneToAgent(selectedZone, selectedAgent);
              Alert.alert(
                'Success!',
                `${result.assigned_orders} order(s) from ${zone.name} assigned to ${agent.name}.`,
                [{ text: 'OK', onPress: () => { setSelectedZone(null); setSelectedAgent(null); loadData(); } }]
              );
            } catch (err: any) {
              Alert.alert('Error', err.message);
            } finally {
              setAssigning(false);
            }
          }
        }
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} tintColor={COLORS.primary} />}
      >

        {/* Zone Selection */}
        <Text style={styles.sectionLabel}>① Select Zone</Text>
        <Text style={styles.sectionHint}>Orders are automatically grouped by delivery location relative to Vyttila warehouse.</Text>
        <View style={styles.zonesGrid}>
          {zones.map(z => {
            const isActive = selectedZone === z.zone_id;
            const color = ZONE_COLORS[z.name] ?? COLORS.primary;
            const icon = ZONE_ICONS[z.name] ?? 'place';
            return (
              <TouchableOpacity
                key={z.zone_id}
                style={[styles.zoneCard, isActive && { borderColor: color, borderWidth: 2, backgroundColor: `${color}10` }]}
                onPress={() => { setSelectedZone(z.zone_id); setSelectedAgent(null); }}
              >
                <View style={[styles.zoneIcon, { backgroundColor: `${color}20` }]}>
                  <MaterialIcons name={icon} size={28} color={color} />
                </View>
                <Text style={[styles.zoneName, isActive && { color }]}>{z.name}</Text>
                <Text style={styles.zoneStat}>{z.pending_count} pending</Text>
                <Text style={styles.zoneStat2}>{z.agent_count} agent{z.agent_count !== 1 ? 's' : ''}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Agent Selection */}
        <Text style={[styles.sectionLabel, { marginTop: 24 }]}>② Select Agent</Text>

        {onlineAgents.length > 0 && (
          <>
            <Text style={styles.agentGroupLabel}>🟢 Online</Text>
            {onlineAgents.map(a => (
              <TouchableOpacity
                key={a.agent_id}
                style={[styles.agentCard, selectedAgent === a.agent_id && styles.agentCardActive]}
                onPress={() => setSelectedAgent(a.agent_id)}
              >
                <View style={styles.agentLeft}>
                  <View style={styles.agentAvatar}>
                    <MaterialIcons name="person" size={22} color={COLORS.primary} />
                    <View style={[styles.dot, { backgroundColor: COLORS.green500 }]} />
                  </View>
                  <View>
                    <Text style={styles.agentName}>{a.name}</Text>
                    <Text style={styles.agentSub}>Zone: {zones.find(z => z.zone_id === a.zone_id)?.name ?? 'Unassigned'}</Text>
                  </View>
                </View>
                {selectedAgent === a.agent_id && (
                  <MaterialIcons name="check-circle" size={22} color={COLORS.primary} />
                )}
              </TouchableOpacity>
            ))}
          </>
        )}

        {offlineAgents.length > 0 && (
          <>
            <Text style={[styles.agentGroupLabel, { color: COLORS.slate400 }]}>⚫ Offline</Text>
            {offlineAgents.map(a => (
              <View key={a.agent_id} style={[styles.agentCard, { opacity: 0.45 }]}>
                <View style={styles.agentLeft}>
                  <View style={styles.agentAvatar}>
                    <MaterialIcons name="person-off" size={22} color={COLORS.slate400} />
                    <View style={[styles.dot, { backgroundColor: COLORS.slate400 }]} />
                  </View>
                  <View>
                    <Text style={[styles.agentName, { color: COLORS.slate500 }]}>{a.name}</Text>
                    <Text style={styles.agentSub}>Offline — cannot be assigned</Text>
                  </View>
                </View>
              </View>
            ))}
          </>
        )}

        {agents.length === 0 && (
          <Text style={styles.emptyText}>No agents found. Add agents from the Agents tab.</Text>
        )}
      </ScrollView>

      {/* Assign Button */}
      <View style={styles.bottomBar}>
        {selectedZoneData && (
          <Text style={styles.summaryText}>
            {selectedZoneData.pending_count} order{selectedZoneData.pending_count !== 1 ? 's' : ''} in <Text style={{ fontWeight: '800' }}>{selectedZoneData.name}</Text>
          </Text>
        )}
        <TouchableOpacity
          style={[styles.assignBtn, (!selectedZone || !selectedAgent || assigning) && { opacity: 0.55 }]}
          onPress={handleAssign}
          disabled={!selectedZone || !selectedAgent || assigning}
        >
          <MaterialIcons name="assignment-turned-in" size={20} color={COLORS.white} />
          <Text style={styles.assignBtnText}>{assigning ? 'Assigning...' : 'Assign Zone to Agent'}</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.backgroundLight },
  container: { flex: 1, backgroundColor: COLORS.backgroundLight },
  sectionLabel: { fontSize: 13, fontWeight: '800', color: COLORS.slate700, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 4 },
  sectionHint: { fontSize: 12, color: COLORS.slate400, marginBottom: 14 },
  zonesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  zoneCard: {
    width: '47%', backgroundColor: COLORS.white, borderRadius: 16, padding: 16,
    alignItems: 'center', borderWidth: 1.5, borderColor: COLORS.slate200, ...SHADOWS.small,
  },
  zoneIcon: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  zoneName: { fontSize: 13, fontWeight: '700', color: COLORS.slate900, textAlign: 'center' },
  zoneStat: { fontSize: 12, fontWeight: '700', color: COLORS.primary, marginTop: 4 },
  zoneStat2: { fontSize: 11, color: COLORS.slate500, marginTop: 2 },
  agentGroupLabel: { fontSize: 12, fontWeight: '700', color: COLORS.green600, marginTop: 8, marginBottom: 6 },
  agentCard: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: COLORS.white, padding: 14, borderRadius: 12, marginBottom: 8,
    borderWidth: 1.5, borderColor: COLORS.slate200, ...SHADOWS.small,
  },
  agentCardActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primaryLight },
  agentLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  agentAvatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.primaryLight, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', bottom: 0, right: 0, width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: COLORS.white },
  agentName: { fontSize: 15, fontWeight: '700', color: COLORS.slate900 },
  agentSub: { fontSize: 12, color: COLORS.slate500, marginTop: 2 },
  emptyText: { textAlign: 'center', color: COLORS.slate400, marginTop: 24, fontStyle: 'italic' },
  bottomBar: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: COLORS.white, padding: 16, borderTopWidth: 1,
    borderTopColor: COLORS.slate200, ...SHADOWS.large,
  },
  summaryText: { fontSize: 13, color: COLORS.slate600, marginBottom: 10, textAlign: 'center' },
  assignBtn: {
    backgroundColor: COLORS.primary, height: 52, borderRadius: 12,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, ...SHADOWS.medium,
  },
  assignBtnText: { color: COLORS.white, fontSize: 15, fontWeight: '700' },
});
