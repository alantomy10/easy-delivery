import React, { useEffect, useState, useRef } from 'react';
import { View, Text, StyleSheet, FlatList, TextInput, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import MapView, { Marker } from 'react-native-maps';
import { COLORS, SHADOWS } from '../../constants/theme';
import { getAgents } from '../../services/api';
import { Agent } from '../../types';

export default function ManagerLiveTrackingScreen() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<string | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = async () => {
    try {
      const data = await getAgents();
      setAgents(data);
    } catch (err) { console.error(err); }
  };

  useEffect(() => {
    load();
    intervalRef.current = setInterval(load, 10000); // Poll every 10s
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, []);

  const filtered = agents.filter(a => {
    if (!a.is_online) return false;
    if (search && !a.name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const onlineCount = agents.filter(a => a.is_online).length;

  return (
    <View style={styles.container}>
      {/* Map View */}
      <View style={styles.mapArea}>
        <MapView
          style={StyleSheet.absoluteFillObject}
          initialRegion={{
            latitude: onlineCount > 0 ? filtered[0]?.current_lat || 9.9312 : 9.9312,
            longitude: onlineCount > 0 ? filtered[0]?.current_lng || 76.2673 : 76.2673,
            latitudeDelta: 0.2,
            longitudeDelta: 0.2,
          }}
        >
          {filtered.map(agent => (
              <Marker
                key={`agent-${agent.agent_id}`}
                coordinate={{ latitude: agent.current_lat, longitude: agent.current_lng }}
                title={agent.name}
                description="Online Agent"
                pinColor={COLORS.green500}
              />
          ))}
        </MapView>
      </View>

      {/* Bottom Panel */}
      <View style={styles.panel}>
        <View style={styles.panelHandle} />

        {/* Search */}
        <View style={styles.searchRow}>
          <MaterialIcons name="search" size={18} color={COLORS.slate400} />
          <TextInput style={styles.searchInput} placeholder="Search agents..." placeholderTextColor={COLORS.slate400} value={search} onChangeText={setSearch} />
        </View>

        {/* Filter - removed as per request to only show online agents */}

        {/* Agents */}
        <FlatList
          data={filtered}
          keyExtractor={i => String(i.agent_id)}
          contentContainerStyle={{ gap: 8, paddingBottom: 16 }}
          renderItem={({ item }) => (
            <View style={styles.agentCard}>
              <View style={styles.agentLeft}>
                <View style={styles.avatar}>
                  <MaterialIcons name="person" size={20} color={COLORS.primary} />
                  <View style={[styles.statusDot, { backgroundColor: COLORS.green500 }]} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.agentName}>{item.name}</Text>
                  <View style={styles.coordRow}>
                    <MaterialIcons name="my-location" size={12} color={COLORS.slate400} />
                    <Text style={styles.coordText}>{item.current_lat.toFixed(4)}, {item.current_lng.toFixed(4)}</Text>
                  </View>
                </View>
                <View style={[styles.statusBadge, { backgroundColor: COLORS.greenLight }]}>
                  <Text style={[styles.statusText, { color: COLORS.green600 }]}>
                    Online
                  </Text>
                </View>
              </View>
            </View>
          )}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.backgroundLight },
  mapArea: { flex: 0.4, backgroundColor: COLORS.slate200, alignItems: 'center', justifyContent: 'center' },
  mapText: { fontSize: 18, fontWeight: '600', color: COLORS.slate400, marginTop: 8 },
  mapSubtext: { fontSize: 13, color: COLORS.slate500 },
  zoomControls: { position: 'absolute', right: 16, top: 16, gap: 4 },
  zoomBtn: { width: 36, height: 36, borderRadius: 8, backgroundColor: COLORS.white, alignItems: 'center', justifyContent: 'center', ...SHADOWS.small },
  panel: { flex: 0.6, backgroundColor: COLORS.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, ...SHADOWS.medium },
  panelHandle: { width: 48, height: 5, backgroundColor: COLORS.slate300, borderRadius: 3, alignSelf: 'center', marginBottom: 12 },
  searchRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.slate100,
    borderRadius: 12, paddingHorizontal: 12, height: 40, marginBottom: 12,
  },
  searchInput: { flex: 1, marginLeft: 8, fontSize: 14, color: COLORS.slate900 },
  filterRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  filterChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 16, backgroundColor: COLORS.slate100 },
  filterChipActive: { backgroundColor: COLORS.primary },
  filterDot: { width: 8, height: 8, borderRadius: 4 },
  filterText: { fontSize: 12, fontWeight: '600', color: COLORS.slate600 },
  filterTextActive: { color: COLORS.white },
  agentCard: {
    backgroundColor: COLORS.slate50, padding: 14, borderRadius: 12,
    borderWidth: 1, borderColor: `${COLORS.primary}0d`,
  },
  agentLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.primaryLight, alignItems: 'center', justifyContent: 'center' },
  statusDot: { position: 'absolute', bottom: -1, right: -1, width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: COLORS.slate50 },
  agentName: { fontSize: 14, fontWeight: '700', color: COLORS.slate900 },
  coordRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  coordText: { fontSize: 11, color: COLORS.slate500 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  statusText: { fontSize: 10, fontWeight: '700' },
});
