import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Linking, Platform, Alert, Animated, ActivityIndicator
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { decode } from '@googlemaps/polyline-codec';
import { COLORS, SHADOWS } from '../../constants/theme';
import * as Location from 'expo-location';
import { useAuth } from '../../store/authStore';
import { getAgentRoute, reoptimizeRoute } from '../../services/api';

export default function AgentRouteScreen({ navigation }: any) {
  const { agentId } = useAuth();
  const [route, setRoute] = useState<any>(null);
  const [error, setError] = useState('');
  const [optimizing, setOptimizing] = useState(false);
  const [justOptimized, setJustOptimized] = useState(false);
  const mapRef = useRef<MapView>(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // ------ Data loading ------
  const loadRoute = useCallback(() => {
    if (!agentId) return;
    getAgentRoute(agentId)
      .then(setRoute)
      .catch(() => setError('No active route found. Ask your manager to assign you one.'));
  }, [agentId]);

  useEffect(() => { loadRoute(); }, [loadRoute]);

  // Pulse animation when optimizing
  useEffect(() => {
    if (optimizing) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.15, duration: 600, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
        ])
      ).start();
    } else {
      pulseAnim.stopAnimation();
      pulseAnim.setValue(1);
    }
  }, [optimizing, pulseAnim]);

  // ------ Derived state ------
  const allStops = route?.stops ?? [];
  const remaining = allStops.filter((s: any) => s.status !== 'delivered');
  const delivered = allStops.filter((s: any) => s.status === 'delivered');
  const nextStop = remaining[0] ?? null;
  const allDone = allStops.length > 0 && remaining.length === 0;
  const progress = allStops.length > 0 ? (delivered.length / allStops.length) * 100 : 0;

  // Ensure lat/lng are numbers
  const stopsWithCoords = remaining
    .map((s: any) => ({ ...s, latitude: Number(s.latitude), longitude: Number(s.longitude) }))
    .filter((s: any) => s.latitude !== 0 && s.longitude !== 0 && !isNaN(s.latitude));

  const hasValidCoords = stopsWithCoords.length > 0;

  let coordinates: { latitude: number; longitude: number }[] = [];
  if (route?.route_polyline) {
    try {
      coordinates = decode(route.route_polyline).map(([lat, lng]) => ({ latitude: lat, longitude: lng }));
    } catch { /* ignore */ }
  }
  if (coordinates.length === 0 && stopsWithCoords.length > 0) {
    coordinates = stopsWithCoords.map((s: any) => ({ latitude: s.latitude, longitude: s.longitude }));
  }

  const initialRegion = stopsWithCoords[0] ? {
    latitude: Number(nextStop?.latitude ?? stopsWithCoords[0].latitude),
    longitude: Number(nextStop?.longitude ?? stopsWithCoords[0].longitude),
    latitudeDelta: 0.05,
    longitudeDelta: 0.05,
  } : undefined;

  // ------ Actions ------
  const handleStartNavigation = () => {
    if (!nextStop) return;
    const lat = Number(nextStop.latitude);
    const lng = Number(nextStop.longitude);
    const url = Platform.select({
      ios: `maps://app?daddr=${lat},${lng}`,
      android: `google.navigation:q=${lat},${lng}`
    });
    if (url) Linking.openURL(url);
  };

  const handleReoptimize = async (fromLat?: number, fromLng?: number) => {
    if (!agentId) return;
    setOptimizing(true);
    try {
      let lat = fromLat;
      let lng = fromLng;
      
      if (!lat || !lng) {
        try {
          const { status } = await Location.requestForegroundPermissionsAsync();
          if (status === 'granted') {
            const location = await Location.getCurrentPositionAsync({});
            lat = location.coords.latitude;
            lng = location.coords.longitude;
          } else {
            // Use Kochi center as a fallback if permission denied
            lat = 9.9312;
            lng = 76.2673;
          }
        } catch (locErr) {
          lat = 9.9312;
          lng = 76.2673;
        }
      }

      const result = await reoptimizeRoute(agentId, lat!, lng!);
      setRoute(result);
      setJustOptimized(true);
      setTimeout(() => setJustOptimized(false), 4000);
      // Pan map to fit new route
      if (result.route_polyline) {
        const newCoords = decode(result.route_polyline).map(([la, lo]) => ({ latitude: la, longitude: lo }));
        setTimeout(() => {
          mapRef.current?.fitToCoordinates(newCoords, {
            edgePadding: { top: 60, right: 60, bottom: 60, left: 60 },
            animated: true,
          });
        }, 800);
      }
    } catch (e) {
      Alert.alert('Optimization Failed', 'Could not re-optimize route. Please try again.');
    } finally {
      setOptimizing(false);
    }
  };

  const handleDeliveryComplete = () => {
    if (!nextStop) return;
    navigation.navigate('AgentOrderDetails', { orderId: nextStop.order_id });
  };

  const formatTime = (mins: number) => {
    if (mins < 60) return `${mins} min`;
    return `${Math.floor(mins / 60)}h ${mins % 60}m`;
  };

  // ------ Render ------
  return (
    <View style={styles.container}>

      {/* ── MAP AREA ── */}
      <View style={styles.mapArea}>
        {initialRegion && hasValidCoords ? (
          <MapView
            ref={mapRef}
            style={StyleSheet.absoluteFillObject}
            initialRegion={initialRegion}
            onMapReady={() => {
              if (coordinates.length > 0) {
                setTimeout(() => {
                  mapRef.current?.fitToCoordinates(coordinates, {
                    edgePadding: { top: 60, right: 60, bottom: 60, left: 60 },
                    animated: true,
                  });
                }, 500);
              }
            }}
          >
            {stopsWithCoords.map((stop: any, i: number) => (
              <Marker
                key={stop.order_id}
                coordinate={{ latitude: stop.latitude, longitude: stop.longitude }}
                title={`Stop ${i + 1}: ${stop.customer_name}`}
                description={stop.address}
                pinColor={i === 0 ? COLORS.primary : '#ffa040'}
              />
            ))}
            {delivered.map((stop: any) => (
              <Marker
                key={`d-${stop.order_id}`}
                coordinate={{ latitude: Number(stop.latitude), longitude: Number(stop.longitude) }}
                title={`✓ ${stop.customer_name}`}
                pinColor={COLORS.slate400}
                opacity={0.5}
              />
            ))}
            {coordinates.length > 0 && (
              <Polyline coordinates={coordinates} strokeColor={COLORS.primary} strokeWidth={5} />
            )}
          </MapView>
        ) : route && !hasValidCoords ? (
          <View style={styles.noCoordsOverlay}>
            <MaterialIcons name="location-off" size={48} color={COLORS.slate400} />
            <Text style={styles.noCoordsText}>No GPS coordinates on this route.</Text>
            <Text style={styles.noCoordsSubtext}>Orders need latitude & longitude to show on the map.</Text>
          </View>
        ) : (
          <Text style={styles.mapText}>{error || 'Loading Route...'}</Text>
        )}

        {/* Optimize FAB overlay on map */}
        {route && !allDone && remaining.length > 1 && (
          <Animated.View style={[styles.optimizeFab, { transform: [{ scale: pulseAnim }] }]}>
            <TouchableOpacity
              style={styles.optimizeFabBtn}
              onPress={() => handleReoptimize()}
              disabled={optimizing}
            >
              {optimizing ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <MaterialIcons name="alt-route" size={22} color={COLORS.white} />
              )}
            </TouchableOpacity>
          </Animated.View>
        )}

        {/* Progress bar */}
        {allStops.length > 0 && (
          <View style={styles.progressBar}>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${progress}%` as any }]} />
            </View>
            <Text style={styles.progressText}>{delivered.length}/{allStops.length} delivered</Text>
          </View>
        )}
      </View>

      {/* ── BOTTOM PANEL ── */}
      <View style={styles.bottomPanel}>
        <View style={styles.dragHandle} />

        {error ? (
          <View style={styles.centerBox}>
            <MaterialIcons name="info-outline" size={32} color={COLORS.slate400} />
            <Text style={styles.errorText}>{error}</Text>
          </View>

        ) : allDone ? (
          <View style={styles.centerBox}>
            <Text style={{ fontSize: 48 }}>🎉</Text>
            <Text style={styles.allDoneTitle}>All Deliveries Done!</Text>
            <Text style={styles.allDoneSubtitle}>You've completed all {allStops.length} stops.</Text>
          </View>

        ) : !route ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={{ color: COLORS.slate500, marginTop: 12 }}>Loading your route...</Text>
          </View>

        ) : nextStop ? (
          <>
            {/* Just optimized banner */}
            {justOptimized && (
              <View style={styles.optimizedBanner}>
                <MaterialIcons name="check-circle" size={16} color={COLORS.green600} />
                <Text style={styles.optimizedBannerText}>
                  Route re-optimized with live traffic! 🚦
                </Text>
              </View>
            )}

            {/* ETA & Distance row */}
            {(route.estimated_time_min > 0 || route.total_distance_km > 0) && (
              <View style={styles.statsRow}>
                <View style={styles.statChip}>
                  <MaterialIcons name="schedule" size={14} color={COLORS.primary} />
                  <Text style={styles.statChipText}>{formatTime(route.estimated_time_min)}</Text>
                </View>
                <View style={styles.statChip}>
                  <MaterialIcons name="straighten" size={14} color={COLORS.primary} />
                  <Text style={styles.statChipText}>{route.total_distance_km} km</Text>
                </View>
                <View style={styles.statChip}>
                  <MaterialIcons name="local-shipping" size={14} color={COLORS.slate500} />
                  <Text style={styles.statChipText}>{remaining.length} remaining</Text>
                </View>
              </View>
            )}

            {/* Next stop card */}
            <View style={styles.nextStopCard}>
              <View style={styles.nextStopBadge}>
                <Text style={styles.nextStopBadgeText}>NEXT</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.nextStopName}>{nextStop.customer_name}</Text>
                <Text style={styles.nextStopAddr} numberOfLines={2}>{nextStop.address}</Text>
              </View>
              <TouchableOpacity style={styles.detailsBtn} onPress={handleDeliveryComplete}>
                <MaterialIcons name="chevron-right" size={24} color={COLORS.primary} />
              </TouchableOpacity>
            </View>

            {/* Action buttons */}
            <View style={styles.actionRow}>
              <TouchableOpacity style={styles.navBtn} onPress={handleStartNavigation}>
                <MaterialIcons name="navigation" size={20} color={COLORS.white} />
                <Text style={styles.navBtnText}>Navigate</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.reoptBtn, optimizing && { opacity: 0.7 }]}
                onPress={() => handleReoptimize()}
                disabled={optimizing}
              >
                {optimizing ? (
                  <ActivityIndicator size="small" color={COLORS.primary} />
                ) : (
                  <MaterialIcons name="alt-route" size={20} color={COLORS.primary} />
                )}
                <Text style={styles.reoptBtnText}>
                  {optimizing ? 'Optimizing...' : 'Re-Optimize'}
                </Text>
              </TouchableOpacity>
            </View>

            {/* All stops list */}
            <ScrollView style={{ maxHeight: 220 }} showsVerticalScrollIndicator={false}>
              <Text style={styles.stopsLabel}>All Stops</Text>
              {allStops.map((stop: any, i: number) => {
                const isDone = stop.status === 'delivered';
                const isNext = stop.order_id === nextStop.order_id;
                return (
                  <View key={stop.order_id} style={[styles.stopItem, isNext && styles.stopItemActive]}>
                    <View style={[
                      styles.stopBullet,
                      isDone ? styles.stopBulletDone : isNext ? styles.stopBulletNext : {}
                    ]}>
                      {isDone
                        ? <MaterialIcons name="check" size={14} color={COLORS.white} />
                        : <Text style={styles.stopBulletText}>{i + 1}</Text>
                      }
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.stopItemName, isDone && styles.stopItemDone]}>
                        {stop.customer_name}
                      </Text>
                      <Text style={styles.stopItemAddr} numberOfLines={1}>{stop.address}</Text>
                    </View>
                    {isDone && (
                      <View style={styles.deliveredTag}>
                        <Text style={styles.deliveredTagText}>✓ Done</Text>
                      </View>
                    )}
                    {isNext && !isDone && (
                      <View style={styles.nextTag}>
                        <Text style={styles.nextTagText}>Next ▶</Text>
                      </View>
                    )}
                  </View>
                );
              })}
            </ScrollView>
          </>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fa' },
  mapArea: { flex: 1, backgroundColor: COLORS.slate200, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  mapText: { fontSize: 16, fontWeight: '600', color: COLORS.slate400 },
  noCoordsOverlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 12 },
  noCoordsText: { fontSize: 16, fontWeight: '700', color: COLORS.slate700, textAlign: 'center' },
  noCoordsSubtext: { fontSize: 13, color: COLORS.slate500, textAlign: 'center' },

  // FAB over map
  optimizeFab: { position: 'absolute', top: 16, right: 16 },
  optimizeFabBtn: {
    width: 52, height: 52, borderRadius: 26, backgroundColor: COLORS.primary,
    alignItems: 'center', justifyContent: 'center', ...SHADOWS.large,
  },

  // Progress
  progressBar: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: 'rgba(255,255,255,0.9)', paddingHorizontal: 16, paddingVertical: 8,
    flexDirection: 'row', alignItems: 'center', gap: 12,
  },
  progressTrack: { flex: 1, height: 6, backgroundColor: COLORS.slate200, borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: COLORS.primary, borderRadius: 3 },
  progressText: { fontSize: 12, fontWeight: '600', color: COLORS.slate600 },

  // Panel
  bottomPanel: {
    backgroundColor: COLORS.white, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 20, paddingBottom: 32, ...SHADOWS.large, maxHeight: '55%',
  },
  dragHandle: { width: 48, height: 5, backgroundColor: COLORS.slate200, borderRadius: 3, alignSelf: 'center', marginBottom: 16 },
  centerBox: { alignItems: 'center', gap: 12, paddingVertical: 24 },
  errorText: { fontSize: 14, color: COLORS.slate500, textAlign: 'center', marginTop: 8 },
  allDoneTitle: { fontSize: 22, fontWeight: '800', color: COLORS.slate900 },
  allDoneSubtitle: { fontSize: 14, color: COLORS.slate500 },

  // Just-optimized banner
  optimizedBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#f0fdf4', borderRadius: 10, padding: 10,
    marginBottom: 12, borderWidth: 1, borderColor: '#bbf7d0',
  },
  optimizedBannerText: { fontSize: 13, fontWeight: '600', color: COLORS.green600, flex: 1 },

  // Stats
  statsRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  statChip: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: COLORS.slate100, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6,
  },
  statChipText: { fontSize: 12, fontWeight: '600', color: COLORS.slate700 },

  // Next stop
  nextStopCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: '#fff7ed', borderRadius: 14, padding: 14,
    marginBottom: 14, borderWidth: 1, borderColor: '#fed7aa',
  },
  nextStopBadge: {
    backgroundColor: COLORS.primary, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  nextStopBadgeText: { color: COLORS.white, fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  nextStopName: { fontSize: 16, fontWeight: '700', color: COLORS.slate900 },
  nextStopAddr: { fontSize: 12, color: COLORS.slate500, marginTop: 2 },
  detailsBtn: { padding: 4 },

  // Actions
  actionRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  navBtn: {
    flex: 1, height: 50, backgroundColor: COLORS.primary, borderRadius: 12,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, ...SHADOWS.large,
  },
  navBtnText: { color: COLORS.white, fontSize: 14, fontWeight: '700' },
  reoptBtn: {
    flex: 1, height: 50, backgroundColor: '#fff7ed', borderRadius: 12, borderWidth: 1.5,
    borderColor: COLORS.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  reoptBtnText: { color: COLORS.primary, fontSize: 14, fontWeight: '700' },

  // Stops list
  stopsLabel: { fontSize: 11, fontWeight: '700', color: COLORS.slate500, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 },
  stopItem: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderRadius: 10, paddingHorizontal: 4 },
  stopItemActive: { backgroundColor: '#fff7ed' },
  stopBullet: {
    width: 28, height: 28, borderRadius: 14, backgroundColor: COLORS.slate200,
    alignItems: 'center', justifyContent: 'center',
  },
  stopBulletNext: { backgroundColor: COLORS.primary },
  stopBulletDone: { backgroundColor: COLORS.green600 },
  stopBulletText: { fontSize: 12, fontWeight: '700', color: COLORS.slate700 },
  stopItemName: { fontSize: 14, fontWeight: '600', color: COLORS.slate900 },
  stopItemDone: { textDecorationLine: 'line-through', opacity: 0.5 },
  stopItemAddr: { fontSize: 12, color: COLORS.slate500 },
  deliveredTag: { backgroundColor: '#dcfce7', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  deliveredTagText: { fontSize: 10, fontWeight: '700', color: COLORS.green600 },
  nextTag: { backgroundColor: '#fff7ed', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3, borderWidth: 1, borderColor: COLORS.primary },
  nextTagText: { fontSize: 10, fontWeight: '700', color: COLORS.primary },
});
