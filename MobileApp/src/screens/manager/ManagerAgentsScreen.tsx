import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, RefreshControl, Alert, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '../../constants/theme';
import { getAgents, deleteAgent, getPendingAgents, approveAgent, rejectAgent } from '../../services/api';
import { Agent } from '../../types';

type TabType = 'all' | 'active' | 'inactive' | 'pending';

export default function ManagerAgentsScreen({ navigation }: any) {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [pendingAgents, setPendingAgents] = useState<Agent[]>([]);
  const [activeTab, setActiveTab] = useState<TabType>('all');
  const [refreshing, setRefreshing] = useState(false);

  const loadAgents = useCallback(async () => {
    try {
      const [allAgents, pending] = await Promise.all([
        getAgents(),
        getPendingAgents(),
      ]);
      setAgents(allAgents);
      setPendingAgents(pending);
    } catch (err) {
      console.error(err);
    }
  }, []);

  useEffect(() => { loadAgents(); }, [loadAgents]);
  useEffect(() => { const u = navigation.addListener('focus', loadAgents); return u; }, [navigation, loadAgents]);
  const onRefresh = async () => { setRefreshing(true); await loadAgents(); setRefreshing(false); };

  const activeCount = agents.filter(a => a.is_online).length;

  const getFilteredAgents = () => {
    if (activeTab === 'pending') return pendingAgents;
    if (activeTab === 'active') return agents.filter(a => a.is_online);
    if (activeTab === 'inactive') return agents.filter(a => !a.is_online && a.status !== 'inactive');
    return agents;
  };

  const handleDelete = (agent: Agent) => {
    Alert.alert(
      'Remove Agent',
      `Remove ${agent.name} from the system? This will also delete their login account and cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove', style: 'destructive',
          onPress: async () => {
            try {
              await deleteAgent(agent.agent_id);
              setAgents(prev => prev.filter(a => a.agent_id !== agent.agent_id));
            } catch {
              Alert.alert('Error', 'Failed to remove agent. Please try again.');
            }
          }
        }
      ]
    );
  };

  const handleApprove = async (agent: Agent) => {
    Alert.alert(
      'Approve Agent',
      `Approve ${agent.name}'s registration? They will be able to login and start accepting deliveries.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Approve',
          onPress: async () => {
            try {
              await approveAgent(agent.agent_id);
              setPendingAgents(prev => prev.filter(a => a.agent_id !== agent.agent_id));
              await loadAgents();
              Alert.alert('Approved', `${agent.name} can now login.`);
            } catch (err: any) {
              Alert.alert('Error', err.message || 'Failed to approve agent.');
            }
          }
        }
      ]
    );
  };

  const handleReject = async (agent: Agent) => {
    Alert.alert(
      'Reject Registration',
      `Reject ${agent.name}'s registration? Their account will be removed.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reject',
          style: 'destructive',
          onPress: async () => {
            try {
              await rejectAgent(agent.agent_id);
              setPendingAgents(prev => prev.filter(a => a.agent_id !== agent.agent_id));
              Alert.alert('Rejected', 'Registration has been rejected.');
            } catch (err: any) {
              Alert.alert('Error', err.message || 'Failed to reject agent.');
            }
          }
        }
      ]
    );
  };

  const renderAgentCard = ({ item }: { item: Agent }) => {
    const isPending = activeTab === 'pending';

    return (
      <TouchableOpacity 
        style={[styles.agentCard, !isPending && !item.is_online && { opacity: 0.75 }]}
        disabled={isPending}
        onPress={() => navigation.navigate('ManagerAgentDetails', { agent_id: item.agent_id })}
      >
        <View style={styles.agentLeft}>
          <View style={styles.avatar}>
            <MaterialIcons name="person" size={24} color={COLORS.primary} />
            {!isPending && (
              <View style={[styles.statusDot, {
                backgroundColor: item.is_online ? COLORS.green500 : COLORS.slate400
              }]} />
            )}
            {isPending && (
              <View style={[styles.statusDot, { backgroundColor: '#f59e0b' }]} />
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.agentName}>{item.name}</Text>
            {item.email && <Text style={styles.agentEmail}>{item.email}</Text>}
            {item.address && <Text style={styles.agentDetail} numberOfLines={1}>{item.address}</Text>}
            {isPending ? (
              <Text style={[styles.agentStatus, { color: '#f59e0b' }]}>
                ● Pending Approval
              </Text>
            ) : (
              <Text style={[styles.agentStatus, {
                color: item.is_online ? COLORS.green600 : COLORS.slate400
              }]}>
                {item.is_online ? '● Online' : '● Offline'}
              </Text>
            )}
          </View>
        </View>

        {isPending ? (
          <View style={styles.approvalButtons}>
            <TouchableOpacity style={styles.approveBtn} onPress={() => handleApprove(item)}>
              <MaterialIcons name="check" size={18} color={COLORS.white} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.rejectBtn} onPress={() => handleReject(item)}>
              <MaterialIcons name="close" size={18} color={COLORS.white} />
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDelete(item)}>
            <MaterialIcons name="person-remove" size={18} color="#ef4444" />
          </TouchableOpacity>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>

      {/* Summary stats */}
      <View style={styles.statsRow}>
        <View style={styles.miniStat}>
          <Text style={styles.miniStatLabel}>Online</Text>
          <Text style={[styles.miniStatValue, { color: COLORS.green600 }]}>{activeCount}</Text>
        </View>
        <View style={styles.miniStat}>
          <Text style={styles.miniStatLabel}>Total Agents</Text>
          <Text style={styles.miniStatValue}>{agents.length}</Text>
        </View>
        {pendingAgents.length > 0 && (
          <View style={[styles.miniStat, { backgroundColor: '#fef3c7', borderColor: '#f59e0b' }]}>
            <Text style={styles.miniStatLabel}>Pending</Text>
            <Text style={[styles.miniStatValue, { color: '#f59e0b' }]}>{pendingAgents.length}</Text>
          </View>
        )}
      </View>

      {/* Status filter tabs */}
      <View style={styles.tabs}>
        {(['all', 'active', 'inactive', 'pending'] as TabType[]).map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[styles.tab, activeTab === tab && styles.tabActive]}
            onPress={() => setActiveTab(tab)}
          >
            <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
              {tab === 'all' ? 'All' : tab === 'active' ? 'Online' : tab === 'inactive' ? 'Offline' : `Pending (${pendingAgents.length})`}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Agent list */}
      <FlatList
        data={getFilteredAgents()}
        keyExtractor={i => String(i.agent_id)}
        contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 100 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <MaterialIcons name="group" size={40} color={COLORS.slate300} />
            <Text style={styles.emptyText}>
              {activeTab === 'pending' ? 'No pending registrations' : 'No agents found'}
            </Text>
          </View>
        }
        renderItem={renderAgentCard}
      />

      {/* Add Agent FAB */}
      <TouchableOpacity style={styles.fab} onPress={() => navigation.navigate('ManagerAddAgent')}>
        <MaterialIcons name="person-add" size={22} color={COLORS.white} />
        <Text style={styles.fabText}>Add Agent</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.backgroundLight },
  statsRow: { flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  miniStat: {
    flex: 1, backgroundColor: COLORS.white, borderRadius: 12, padding: 14,
    borderWidth: 1, borderColor: `${COLORS.primary}1a`, ...SHADOWS.small,
  },
  miniStatLabel: { fontSize: 11, fontWeight: '600', color: COLORS.slate500, textTransform: 'uppercase', letterSpacing: 0.5 },
  miniStatValue: { fontSize: 24, fontWeight: '700', color: COLORS.slate900, marginTop: 4 },
  tabs: { flexDirection: 'row', paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: `${COLORS.primary}1a` },
  tab: { paddingBottom: 10, paddingRight: 20, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabActive: { borderBottomColor: COLORS.primary },
  tabText: { fontSize: 12, fontWeight: '500', color: COLORS.slate500 },
  tabTextActive: { fontWeight: '700', color: COLORS.slate900 },
  emptyBox: { alignItems: 'center', paddingTop: 60, gap: 12 },
  emptyText: { fontSize: 14, color: COLORS.slate400 },
  agentCard: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: COLORS.white, padding: 14, borderRadius: 14, ...SHADOWS.small,
    borderWidth: 1, borderColor: COLORS.slate100,
  },
  agentLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  avatar: {
    width: 52, height: 52, borderRadius: 26, backgroundColor: COLORS.primaryLight,
    alignItems: 'center', justifyContent: 'center',
  },
  statusDot: { position: 'absolute', bottom: 0, right: 0, width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: COLORS.white },
  agentName: { fontSize: 15, fontWeight: '700', color: COLORS.slate900 },
  agentEmail: { fontSize: 11, color: COLORS.slate500, marginTop: 1 },
  agentDetail: { fontSize: 11, color: COLORS.slate400, marginTop: 1 },
  agentZone: { fontSize: 12, color: COLORS.slate500, marginTop: 2 },
  agentStatus: { fontSize: 11, fontWeight: '600', marginTop: 2 },
  deleteBtn: {
    width: 40, height: 40, borderRadius: 10, backgroundColor: '#fef2f2',
    alignItems: 'center', justifyContent: 'center',
  },
  approvalButtons: { flexDirection: 'row', gap: 8 },
  approveBtn: {
    width: 40, height: 40, borderRadius: 10, backgroundColor: COLORS.green600,
    alignItems: 'center', justifyContent: 'center',
  },
  rejectBtn: {
    width: 40, height: 40, borderRadius: 10, backgroundColor: '#ef4444',
    alignItems: 'center', justifyContent: 'center',
  },
  fab: {
    position: 'absolute', bottom: 24, right: 16, flexDirection: 'row', alignItems: 'center',
    gap: 8, backgroundColor: COLORS.primary, paddingHorizontal: 20, height: 52,
    borderRadius: 26, ...SHADOWS.large,
  },
  fabText: { color: COLORS.white, fontSize: 14, fontWeight: '700' },
});
