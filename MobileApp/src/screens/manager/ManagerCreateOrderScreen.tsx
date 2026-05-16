import React, { useState, useRef } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView,
  Alert, KeyboardAvoidingView, Platform, FlatList, ActivityIndicator
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '../../constants/theme';
import { createOrder } from '../../services/api';

const GOOGLE_API_KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ?? '';

interface Prediction {
  place_id: string;
  description: string;
}

export default function ManagerCreateOrderScreen({ navigation }: any) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');

  // Address search state
  const [searchQuery, setSearchQuery] = useState('');
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [searching, setSearching] = useState(false);

  // Confirmed location state
  const [address, setAddress] = useState('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);

  const [loading, setLoading] = useState(false);
  const [amount, setAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState<'prepaid' | 'cod'>('cod');
  const searchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const searchPlaces = (text: string) => {
    setSearchQuery(text);
    setAddress(''); // Clear confirmed address when typing again
    setLatitude(null);
    setLongitude(null);

    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    if (text.length < 3) { setPredictions([]); return; }

    searchTimeout.current = setTimeout(async () => {
      setSearching(true);
      try {
        const url = `https://maps.googleapis.com/maps/api/place/autocomplete/json?input=${encodeURIComponent(text)}&key=${GOOGLE_API_KEY}&components=country:in&language=en`;
        const res = await fetch(url);
        const json = await res.json();
        if (json.status === 'OK') {
          setPredictions(json.predictions);
        } else {
          setPredictions([]);
        }
      } catch (e) {
        setPredictions([]);
      } finally {
        setSearching(false);
      }
    }, 400);
  };

  const selectPlace = async (prediction: Prediction) => {
    setPredictions([]);
    setSearchQuery(prediction.description);
    setSearching(true);

    try {
      const url = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${prediction.place_id}&fields=geometry,formatted_address&key=${GOOGLE_API_KEY}`;
      const res = await fetch(url);
      const json = await res.json();
      if (json.status === 'OK') {
        const loc = json.result.geometry.location;
        setLatitude(loc.lat);
        setLongitude(loc.lng);
        setAddress(json.result.formatted_address);
        setSearchQuery(json.result.formatted_address);
      }
    } catch (e) {
      Alert.alert('Error', 'Could not fetch place details.');
    } finally {
      setSearching(false);
    }
  };

  const handleCreate = async () => {
    if (!name) { Alert.alert('Error', 'Customer name is required'); return; }
    if (!latitude || !longitude) {
      Alert.alert('Select a Location', 'Please search for and select a delivery address from the suggestions.');
      return;
    }
    setLoading(true);
    try {
      await createOrder({
        customer_name: name,
        customer_phone: phone,
        address,
        latitude,
        longitude,
        items: [],
        total_amount: parseFloat(amount) || 0,
        payment_mode: paymentMode,
      });
      Alert.alert('Order Created!', `Order for ${name} at ${address}`, [
        { text: 'Done', onPress: () => navigation.goBack() }
      ]);
    } catch (err: any) {
      Alert.alert('Error', err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
        
        {/* Customer Information */}
        <Text style={styles.sectionLabel}>Customer Information</Text>
        <View style={styles.field}>
          <Text style={styles.label}>Customer Name *</Text>
          <View style={styles.inputRow}>
            <MaterialIcons name="person" size={20} color={COLORS.slate400} />
            <TextInput
              style={styles.input}
              placeholder="e.g. Alexander Pierce"
              placeholderTextColor={COLORS.slate400}
              value={name}
              onChangeText={setName}
            />
          </View>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Phone Number</Text>
          <View style={styles.inputRow}>
            <MaterialIcons name="call" size={20} color={COLORS.slate400} />
            <TextInput
              style={styles.input}
              placeholder="+91 98765 43210"
              placeholderTextColor={COLORS.slate400}
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
            />
          </View>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Total Amount (₹)</Text>
          <View style={styles.inputRow}>
            <MaterialIcons name="currency-rupee" size={20} color={COLORS.slate400} />
            <TextInput
              style={styles.input}
              placeholder="0.00"
              placeholderTextColor={COLORS.slate400}
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
            />
          </View>
        </View>

        {/* Payment Mode */}
        <View style={styles.field}>
          <Text style={styles.label}>Payment Type *</Text>
          <View style={styles.paymentRow}>
            <TouchableOpacity
              style={[styles.paymentOption, paymentMode === 'cod' && styles.paymentOptionActive]}
              onPress={() => setPaymentMode('cod')}
            >
              <MaterialIcons
                name="payments"
                size={20}
                color={paymentMode === 'cod' ? COLORS.white : COLORS.slate600}
              />
              <Text style={[styles.paymentText, paymentMode === 'cod' && { color: COLORS.white }]}>
                Cash on Delivery
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.paymentOption, paymentMode === 'prepaid' && styles.paymentOptionActive]}
              onPress={() => setPaymentMode('prepaid')}
            >
              <MaterialIcons
                name="credit-card"
                size={20}
                color={paymentMode === 'prepaid' ? COLORS.white : COLORS.slate600}
              />
              <Text style={[styles.paymentText, paymentMode === 'prepaid' && { color: COLORS.white }]}>
                Prepaid
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Delivery Location Search */}
        <Text style={[styles.sectionLabel, { marginTop: 16 }]}>Delivery Location</Text>

        <View style={styles.field}>
          <Text style={styles.label}>Search Address *</Text>
          <View style={[styles.inputRow, latitude ? styles.inputRowSuccess : null]}>
            <MaterialIcons
              name={latitude ? 'check-circle' : 'search'}
              size={20}
              color={latitude ? COLORS.green600 : COLORS.slate400}
            />
            <TextInput
              style={styles.input}
              placeholder="Type a delivery address..."
              placeholderTextColor={COLORS.slate400}
              value={searchQuery}
              onChangeText={searchPlaces}
              autoCorrect={false}
            />
            {searching && <ActivityIndicator size="small" color={COLORS.primary} style={{ marginRight: 8 }} />}
            {searchQuery.length > 0 && !searching && (
              <TouchableOpacity onPress={() => { setSearchQuery(''); setPredictions([]); setLatitude(null); setLongitude(null); setAddress(''); }}>
                <MaterialIcons name="close" size={18} color={COLORS.slate400} />
              </TouchableOpacity>
            )}
          </View>

          {/* Predictions dropdown */}
          {predictions.length > 0 && (
            <View style={styles.dropdown}>
              {predictions.map((p, i) => (
                <TouchableOpacity
                  key={p.place_id}
                  style={[styles.predictionItem, i < predictions.length - 1 && styles.predictionBorder]}
                  onPress={() => selectPlace(p)}
                >
                  <MaterialIcons name="location-on" size={16} color={COLORS.primary} style={{ marginTop: 2 }} />
                  <Text style={styles.predictionText} numberOfLines={2}>{p.description}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {/* Confirmed location badge */}
        {latitude && longitude && (
          <View style={styles.coordBadge}>
            <MaterialIcons name="gps-fixed" size={16} color={COLORS.green600} />
            <Text style={styles.coordText}>
              {latitude.toFixed(5)}, {longitude.toFixed(5)}
            </Text>
            <View style={styles.coordConfirmed}>
              <Text style={styles.coordConfirmedText}>GPS Confirmed ✓</Text>
            </View>
          </View>
        )}

      </ScrollView>

      <View style={styles.bottomAction}>
        <TouchableOpacity
          style={[styles.submitBtn, (loading || !latitude) && { opacity: 0.6 }]}
          onPress={handleCreate}
          disabled={loading || !latitude}
        >
          <Text style={styles.submitText}>{loading ? 'Creating...' : 'Create Order'}</Text>
          <MaterialIcons name="arrow-forward" size={20} color={COLORS.white} />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.white },
  sectionLabel: { fontSize: 11, fontWeight: '700', color: COLORS.slate500, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 16 },
  field: { marginBottom: 16 },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.slate700, marginBottom: 6, marginLeft: 4 },
  inputRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.slate50,
    borderWidth: 1, borderColor: COLORS.slate200, borderRadius: 12, paddingHorizontal: 12,
  },
  inputRowSuccess: { borderColor: COLORS.green600, backgroundColor: '#f0fdf4' },
  input: { flex: 1, height: 48, fontSize: 15, color: COLORS.slate900, marginLeft: 8 },
  paymentRow: { flexDirection: 'row', gap: 12 },
  paymentOption: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    height: 52, backgroundColor: COLORS.slate50, borderRadius: 12,
    borderWidth: 1.5, borderColor: COLORS.slate200,
  },
  paymentOptionActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  paymentText: { fontSize: 13, fontWeight: '600', color: COLORS.slate600 },
  dropdown: {
    backgroundColor: COLORS.white, borderRadius: 12, borderWidth: 1, borderColor: COLORS.slate200,
    marginTop: 4, ...SHADOWS.medium, zIndex: 100,
  },
  predictionItem: {
    flexDirection: 'row', alignItems: 'flex-start', padding: 12, gap: 8,
  },
  predictionBorder: { borderBottomWidth: 1, borderBottomColor: COLORS.slate100 },
  predictionText: { flex: 1, fontSize: 14, color: COLORS.slate800, lineHeight: 20 },
  coordBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#f0fdf4', borderRadius: 10, padding: 12,
    borderWidth: 1, borderColor: '#bbf7d0', marginTop: -8, marginBottom: 16,
  },
  coordText: { flex: 1, fontSize: 13, color: COLORS.slate700, fontFamily: 'monospace' },
  coordConfirmed: { backgroundColor: COLORS.green600, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  coordConfirmedText: { color: COLORS.white, fontSize: 11, fontWeight: '700' },
  bottomAction: { padding: 16, backgroundColor: COLORS.white, borderTopWidth: 1, borderTopColor: COLORS.slate200 },
  submitBtn: {
    backgroundColor: COLORS.primary, height: 56, borderRadius: 12, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: 8, ...SHADOWS.large,
  },
  submitText: { color: COLORS.white, fontSize: 16, fontWeight: '700' },
});
