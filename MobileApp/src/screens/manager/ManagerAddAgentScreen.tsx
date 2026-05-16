import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '../../constants/theme';
import { createAgent } from '../../services/api';

export default function ManagerAddAgentScreen({ navigation }: any) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [address, setAddress] = useState('');
  const [gender, setGender] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleSave = async () => {
    if (!name.trim()) { Alert.alert('Error', 'Name is required'); return; }
    if (!email.trim()) { Alert.alert('Error', 'Email is required'); return; }
    if (!password) { Alert.alert('Error', 'Password is required'); return; }
    if (!address.trim()) { Alert.alert('Error', 'Address is required'); return; }
    if (!gender) { Alert.alert('Error', 'Please select gender'); return; }

    setLoading(true);
    try {
      await createAgent({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone,
        password,
        address: address.trim(),
        gender,
      } as any);
      Alert.alert('Success', 'Agent added! They can now login with the provided credentials.', [
        { text: 'OK', onPress: () => navigation.goBack() }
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
        {/* Avatar */}
        <View style={styles.avatarSection}>
          <View style={styles.avatar}>
            <MaterialIcons name="person" size={40} color={COLORS.primary} />
          </View>
          <Text style={styles.avatarLabel}>New Agent</Text>
        </View>

        {/* Form */}
        <View style={styles.field}>
          <Text style={styles.label}>Full Name *</Text>
          <View style={styles.inputRow}>
            <MaterialIcons name="person-outline" size={20} color={COLORS.slate400} />
            <TextInput
              style={styles.input}
              placeholder="e.g. Michael Scott"
              placeholderTextColor={COLORS.slate400}
              value={name}
              onChangeText={setName}
            />
          </View>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Email Address *</Text>
          <View style={styles.inputRow}>
            <MaterialIcons name="email" size={20} color={COLORS.slate400} />
            <TextInput
              style={styles.input}
              placeholder="agent@example.com"
              placeholderTextColor={COLORS.slate400}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Phone Number</Text>
          <View style={styles.inputRow}>
            <MaterialIcons name="call" size={20} color={COLORS.slate400} />
            <TextInput
              style={styles.input}
              placeholder="9876543210"
              placeholderTextColor={COLORS.slate400}
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              maxLength={10}
            />
          </View>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Password *</Text>
          <View style={styles.inputRow}>
            <MaterialIcons name="lock-outline" size={20} color={COLORS.slate400} />
            <TextInput
              style={styles.input}
              placeholder="Initial password"
              placeholderTextColor={COLORS.slate400}
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
            />
            <TouchableOpacity onPress={() => setShowPassword(p => !p)}>
              <MaterialIcons
                name={showPassword ? 'visibility' : 'visibility-off'}
                size={20}
                color={COLORS.slate400}
              />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Address *</Text>
          <View style={[styles.inputRow, { alignItems: 'flex-start', paddingVertical: 10 }]}>
            <MaterialIcons name="home" size={20} color={COLORS.slate400} style={{ marginTop: 4 }} />
            <TextInput
              style={[styles.input, { height: 72, textAlignVertical: 'top' }]}
              placeholder="Full residential address"
              placeholderTextColor={COLORS.slate400}
              value={address}
              onChangeText={setAddress}
              multiline
            />
          </View>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Gender *</Text>
          <View style={styles.genderRow}>
            {['Male', 'Female', 'Other'].map(g => (
              <TouchableOpacity
                key={g}
                style={[styles.genderChip, gender === g && styles.genderChipActive]}
                onPress={() => setGender(g)}
              >
                <MaterialIcons
                  name={g === 'Male' ? 'male' : g === 'Female' ? 'female' : 'transgender'}
                  size={18}
                  color={gender === g ? COLORS.white : COLORS.slate600}
                />
                <Text style={[styles.genderChipText, gender === g && { color: COLORS.white }]}>{g}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

      </ScrollView>

      <View style={styles.bottomAction}>
        <TouchableOpacity style={[styles.saveBtn, loading && { opacity: 0.7 }]} onPress={handleSave} disabled={loading}>
          <MaterialIcons name="person-add" size={20} color={COLORS.white} />
          <Text style={styles.saveBtnText}>{loading ? 'Creating...' : 'Create Agent'}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.cancelBtn} onPress={() => navigation.goBack()}>
          <Text style={styles.cancelBtnText}>Cancel</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.backgroundLight },
  avatarSection: { alignItems: 'center', marginBottom: 24 },
  avatar: { width: 88, height: 88, borderRadius: 44, backgroundColor: COLORS.primaryLight, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: COLORS.backgroundLight },
  avatarLabel: { fontSize: 13, color: COLORS.slate500, marginTop: 8 },
  field: { marginBottom: 16 },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.slate700, marginBottom: 6, marginLeft: 4 },
  inputRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.white,
    borderWidth: 1, borderColor: `${COLORS.primary}33`, borderRadius: 12, paddingHorizontal: 12, ...SHADOWS.small,
  },
  input: { flex: 1, height: 52, fontSize: 15, color: COLORS.slate900, marginLeft: 8 },
  genderRow: { flexDirection: 'row', gap: 10 },
  genderChip: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 12, borderRadius: 10, backgroundColor: COLORS.white,
    borderWidth: 1, borderColor: `${COLORS.primary}33`,
  },
  genderChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  genderChipText: { fontSize: 13, fontWeight: '600', color: COLORS.slate700 },
  zoneGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  zoneChip: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10, backgroundColor: COLORS.white, borderWidth: 1, borderColor: `${COLORS.primary}33` },
  zoneChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  zoneChipText: { fontSize: 13, fontWeight: '600', color: COLORS.slate700 },
  bottomAction: { padding: 16 },
  saveBtn: {
    backgroundColor: COLORS.primary, height: 52, borderRadius: 12, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: 8, ...SHADOWS.large,
  },
  saveBtnText: { color: COLORS.white, fontSize: 15, fontWeight: '700' },
  cancelBtn: { height: 44, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  cancelBtnText: { color: COLORS.primary, fontSize: 14, fontWeight: '600' },
});
