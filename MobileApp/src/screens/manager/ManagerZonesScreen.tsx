import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, RefreshControl, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import MapView, { Circle } from 'react-native-maps';
import { COLORS, SHADOWS } from '../../constants/theme';
import { getZones } from '../../services/api';
import { Zone } from '../../types';

export default function ManagerZonesScreen() {
  const [zones, setZones] = useState<Zone[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => { try { setZones(await getZones()); } catch (err) { console.error(err); } };
  useEffect(() => { load(); }, []);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const totalOrders = zones.reduce((s, z) => s + z.order_count, 0);
  const totalAgents = zones.reduce((s, z) => s + z.agent_count, 0);

  return (
    <View style={styles.container}>
      <View style={styles.mapArea}>
        {zones.length > 0 ? (
          <MapView
            style={StyleSheet.absoluteFillObject}
            initialRegion={{
              latitude: zones[0].center_lat,
              longitude: zones[0].center_lng,
              latitudeDelta: 0.3,
              longitudeDelta: 0.3,
            }}
          >
            {zones.map((zone) => (
              <Circle
                key={zone.zone_id}
                center={{ latitude: zone.center_lat, longitude: zone.center_lng }}
                radius={5000}
                fillColor={`${COLORS.primary}33`}
                strokeColor={COLORS.primary}
                strokeWidth={2}
              />
            ))}
          </MapView>
        ) : (
          <>
            <MaterialIcons name="map" size={64} color={COLORS.slate300} />
            <Text style={styles.mapText}>No Zones Loaded</Text>
          </>
        )}
      </View>

      {/* Zone Cards */}
      <View style={styles.panel}>
        <View style={styles.panelHandle} />
        <Text style={styles.panelTitle}>Active Zones</Text>
        <FlatList
          data={zones}
          keyExtractor={i => String(i.zone_id)}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />}
          contentContainerStyle={{ gap: 8, paddingBottom: 16 }}
          renderItem={({ item }) => (
            <View style={styles.zoneCard}>
              <View style={styles.zoneHeader}>
                <View style={styles.zoneIcon}>
                  <MaterialIcons name="place" size={20} color={COLORS.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.zoneName}>{item.name}</Text>
                  <Text style={styles.zoneDistrict}>{item.district || 'Unknown District'}</Text>
                </View>
              </View>
              <View style={styles.zoneMeta}>
                <View style={styles.metaChip}>
                  <MaterialIcons name="person" size={14} color={COLORS.primary} />
                  <Text style={styles.metaText}>{item.agent_count} Agents</Text>
                </View>
                <View style={styles.metaChip}>
                  <MaterialIcons name="inventory-2" size={14} color={COLORS.amber600} />
                  <Text style={styles.metaText}>{item.order_count} Orders</Text>
                </View>
                <View style={styles.metaChip}>
                  <MaterialIcons name="pending" size={14} color={COLORS.red500} />
                  <Text style={styles.metaText}>{item.pending_count} Pending</Text>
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
  panel: {
    flex: 0.6, backgroundColor: COLORS.white, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 20, ...SHADOWS.medium,
  },
  panelHandle: { width: 48, height: 5, backgroundColor: COLORS.slate300, borderRadius: 3, alignSelf: 'center', marginBottom: 16 },
  panelTitle: { fontSize: 18, fontWeight: '700', color: COLORS.slate900, marginBottom: 12 },
  zoneCard: {
    backgroundColor: COLORS.slate50, padding: 16, borderRadius: 12,
    borderWidth: 1, borderColor: `${COLORS.primary}0d`,
  },
  zoneHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  zoneIcon: { width: 40, height: 40, borderRadius: 10, backgroundColor: COLORS.primaryLight, alignItems: 'center', justifyContent: 'center' },
  zoneName: { fontSize: 15, fontWeight: '700', color: COLORS.slate900 },
  zoneDistrict: { fontSize: 12, color: COLORS.slate500 },
  zoneMeta: { flexDirection: 'row', gap: 12 },
  metaChip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: COLORS.white, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  metaText: { fontSize: 11, fontWeight: '600', color: COLORS.slate600 },
});
