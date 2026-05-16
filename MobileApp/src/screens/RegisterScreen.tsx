import React, { useState, useEffect, useMemo } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  KeyboardAvoidingView, Platform, ScrollView, Alert, Image
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { COLORS, SHADOWS } from '../constants/theme';
import { request } from '../services/api';

// ── Validation rules ──────────────────────────────────────────────────────────
const validate = {
  email: (v: string) => /^[a-zA-Z0-9._%+-]+@gmail\.com$/i.test(v.trim()),
  phone: (v: string) => /^[6-9]\d{9}$/.test(v.replace(/\s+/g, '')),
  password: {
    capitalFirst: (v: string) => v.length > 0 && /^[A-Z]/.test(v),
    minLength:    (v: string) => v.length >= 8,
    hasNumber:    (v: string) => /\d/.test(v),
    hasSpecial:   (v: string) => /[!@#$%^&*(),.?":{}|<>]/.test(v),
  },
};

// ── Small helper: rule-row indicator ─────────────────────────────────────────
function RuleRow({ label, pass, touched }: { label: string; pass: boolean; touched: boolean }) {
  if (!touched) return null;
  return (
    <View style={ruleStyles.row}>
      <MaterialIcons
        name={pass ? 'check-circle' : 'cancel'}
        size={14}
        color={pass ? COLORS.green600 : '#ef4444'}
      />
      <Text style={[ruleStyles.text, { color: pass ? COLORS.green600 : '#ef4444' }]}>{label}</Text>
    </View>
  );
}

const ruleStyles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  text: { fontSize: 12, fontWeight: '500' },
});

// ── Main Screen ───────────────────────────────────────────────────────────────
export default function RegisterScreen({ navigation }: any) {
  const [name, setName]       = useState('');
  const [phone, setPhone]     = useState('');
  const [email, setEmail]     = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw]   = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [address, setAddress] = useState('');
  const [gender, setGender]   = useState<string | null>(null);
  const [licenseImage, setLicenseImage] = useState<string | null>(null);

  // Track which fields user has touched
  const [touched, setTouch] = useState({ email: false, phone: false, password: false, confirmPassword: false });
  const touch = (field: keyof typeof touched) =>
    setTouch(prev => ({ ...prev, [field]: true }));

  // Derived validity
  const emailOk    = validate.email(email);
  const phoneOk    = validate.phone(phone);
  const pwCapital  = validate.password.capitalFirst(password);
  const pwLength   = validate.password.minLength(password);
  const pwNumber   = validate.password.hasNumber(password);
  const pwSpecial  = validate.password.hasSpecial(password);
  const passwordOk = pwCapital && pwLength && pwNumber && pwSpecial;
  const passwordsMatch = password === confirmPassword && confirmPassword.length > 0;

  const formReady = name.trim() && emailOk && phoneOk && passwordOk && passwordsMatch && address.trim() && !!gender;

  // Image picker for driving license
  const pickLicenseImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.2,
      base64: true,
    });

    if (!result.canceled && result.assets[0]) {
      setLicenseImage(`data:image/jpeg;base64,${result.assets[0].base64}`);
    }
  };

  const takeLicensePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Required', 'Camera access is needed to capture your license.');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.2,
      base64: true,
    });

    if (!result.canceled && result.assets[0]) {
      setLicenseImage(`data:image/jpeg;base64,${result.assets[0].base64}`);
    }
  };

  const handleRegister = async () => {
    // Force-touch all so errors show
    setTouch({ email: true, phone: true, password: true, confirmPassword: true });

    if (!name.trim()) { Alert.alert('Missing Field', 'Full name is required.'); return; }
    if (!emailOk)    { Alert.alert('Invalid Email', 'Please use a valid Gmail address (e.g. name@gmail.com).'); return; }
    if (!phoneOk)    { Alert.alert('Invalid Phone', 'Enter a valid 10-digit Indian mobile number starting with 6-9.'); return; }
    if (!passwordOk) { Alert.alert('Weak Password', 'Password must start with a capital letter, have 8+ characters, include a number and a special character.'); return; }
    if (!passwordsMatch) { Alert.alert('Password Mismatch', 'Passwords do not match.'); return; }
    if (!address.trim()) { Alert.alert('Missing Field', 'Address is required.'); return; }
    if (!gender) { Alert.alert('Missing Field', 'Please select your gender.'); return; }

    setLoading(true);
    try {
      await request('/register', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          phone,
          email: email.trim().toLowerCase(),
          password,
          address: address.trim(),
          gender,
          license_image_url: licenseImage,
        }),
      });
      Alert.alert('OTP Sent', `A verification code has been sent to ${email}`, [
        { text: 'Verify Now', onPress: () => navigation.navigate('OTPVerification', { email }) },
      ]);
    } catch (err: any) {
      Alert.alert('Registration Failed', err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <MaterialIcons name="arrow-back" size={24} color={COLORS.slate700} />
        </TouchableOpacity>

        <Text style={styles.title}>Agent Registration</Text>
        <Text style={styles.subtitle}>Join EasyDelivery as a rider</Text>

        <View style={styles.form}>

          {/* ── Full Name ── */}
          <Text style={styles.label}>Full Name *</Text>
          <View style={styles.inputContainer}>
            <MaterialIcons name="person-outline" size={20} color={COLORS.slate400} />
            <TextInput
              style={styles.input}
              placeholder="John Doe"
              placeholderTextColor={COLORS.slate400}
              value={name}
              onChangeText={setName}
            />
          </View>

          {/* ── Email ── */}
          <Text style={styles.label}>Email Address *</Text>
          <View style={[
            styles.inputContainer,
            touched.email && (emailOk ? styles.inputSuccess : styles.inputError)
          ]}>
            <MaterialIcons
              name="email"
              size={20}
              color={touched.email ? (emailOk ? COLORS.green600 : '#ef4444') : COLORS.slate400}
            />
            <TextInput
              style={styles.input}
              placeholder="name@gmail.com"
              placeholderTextColor={COLORS.slate400}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              onBlur={() => touch('email')}
            />
            {touched.email && (
              <MaterialIcons
                name={emailOk ? 'check-circle' : 'error'}
                size={18}
                color={emailOk ? COLORS.green600 : '#ef4444'}
              />
            )}
          </View>
          {touched.email && !emailOk && (
            <Text style={styles.errorHint}>Only Gmail addresses are accepted (e.g. name@gmail.com)</Text>
          )}

          {/* ── Phone ── */}
          <Text style={styles.label}>Phone Number *</Text>
          <View style={[
            styles.inputContainer,
            touched.phone && (phoneOk ? styles.inputSuccess : styles.inputError)
          ]}>
            <MaterialIcons
              name="phone"
              size={20}
              color={touched.phone ? (phoneOk ? COLORS.green600 : '#ef4444') : COLORS.slate400}
            />
            <TextInput
              style={styles.input}
              placeholder="9876543210"
              placeholderTextColor={COLORS.slate400}
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              maxLength={10}
              onBlur={() => touch('phone')}
            />
            {touched.phone && (
              <MaterialIcons
                name={phoneOk ? 'check-circle' : 'error'}
                size={18}
                color={phoneOk ? COLORS.green600 : '#ef4444'}
              />
            )}
          </View>
          {touched.phone && !phoneOk && (
            <Text style={styles.errorHint}>Enter a valid 10-digit mobile number starting with 6, 7, 8, or 9</Text>
          )}

          {/* ── Password ── */}
          <Text style={styles.label}>Create Password *</Text>
          <View style={[
            styles.inputContainer,
            touched.password && (passwordOk ? styles.inputSuccess : styles.inputError)
          ]}>
            <MaterialIcons
              name="lock-outline"
              size={20}
              color={touched.password ? (passwordOk ? COLORS.green600 : '#ef4444') : COLORS.slate400}
            />
            <TextInput
              style={styles.input}
              placeholder="Password123"
              placeholderTextColor={COLORS.slate400}
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPw}
              onBlur={() => touch('password')}
            />
            <TouchableOpacity onPress={() => setShowPw(p => !p)}>
              <MaterialIcons
                name={showPw ? 'visibility' : 'visibility-off'}
                size={20}
                color={COLORS.slate400}
              />
            </TouchableOpacity>
          </View>

          {/* Password strength rules */}
          {touched.password && (
            <View style={{ marginTop: 4, gap: 2 }}>
              <RuleRow label="Starts with a capital letter"    pass={pwCapital} touched={touched.password} />
              <RuleRow label="At least 8 characters"          pass={pwLength}  touched={touched.password} />
              <RuleRow label="Contains at least one number"   pass={pwNumber}  touched={touched.password} />
              <RuleRow label="Contains a special character"   pass={pwSpecial} touched={touched.password} />
            </View>
          )}

          {/* ── Confirm Password ── */}
          <Text style={styles.label}>Confirm Password *</Text>
          <View style={[
            styles.inputContainer,
            touched.confirmPassword && (passwordsMatch ? styles.inputSuccess : styles.inputError)
          ]}>
            <MaterialIcons
              name="lock-outline"
              size={20}
              color={touched.confirmPassword ? (passwordsMatch ? COLORS.green600 : '#ef4444') : COLORS.slate400}
            />
            <TextInput
              style={styles.input}
              placeholder="Re-enter password"
              placeholderTextColor={COLORS.slate400}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry={!showConfirmPw}
              onBlur={() => touch('confirmPassword')}
            />
            <TouchableOpacity onPress={() => setShowConfirmPw(p => !p)}>
              <MaterialIcons
                name={showConfirmPw ? 'visibility' : 'visibility-off'}
                size={20}
                color={COLORS.slate400}
              />
            </TouchableOpacity>
          </View>
          {touched.confirmPassword && !passwordsMatch && (
            <Text style={styles.errorHint}>Passwords do not match</Text>
          )}

          {/* ── Address ── */}
          <Text style={styles.label}>Address *</Text>
          <View style={styles.inputContainer}>
            <MaterialIcons name="home" size={20} color={COLORS.slate400} />
            <TextInput
              style={styles.input}
              placeholder="Full residential address"
              placeholderTextColor={COLORS.slate400}
              value={address}
              onChangeText={setAddress}
              multiline
            />
          </View>

          {/* ── Gender ── */}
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

          {/* ── Driving License ── */}
          <Text style={styles.label}>Driving License</Text>
          <View style={styles.licenseSection}>
            {licenseImage ? (
              <View style={styles.licensePreview}>
                <Image source={{ uri: licenseImage }} style={styles.licenseImage} />
                <TouchableOpacity style={styles.removeLicenseBtn} onPress={() => setLicenseImage(null)}>
                  <MaterialIcons name="close" size={16} color={COLORS.white} />
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.licenseButtons}>
                <TouchableOpacity style={styles.licenseBtn} onPress={pickLicenseImage}>
                  <MaterialIcons name="photo-library" size={20} color={COLORS.primary} />
                  <Text style={styles.licenseBtnText}>Upload</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.licenseBtn} onPress={takeLicensePhoto}>
                  <MaterialIcons name="camera-alt" size={20} color={COLORS.primary} />
                  <Text style={styles.licenseBtnText}>Camera</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* ── Submit ── */}
          <TouchableOpacity
            style={[styles.registerBtn, (!formReady || loading) && { opacity: 0.55 }]}
            onPress={handleRegister}
            disabled={loading}
          >
            <MaterialIcons name="how-to-reg" size={20} color={COLORS.white} />
            <Text style={styles.btnText}>{loading ? 'Sending Code...' : 'Register & Get OTP'}</Text>
          </TouchableOpacity>

        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.backgroundLight },
  backBtn: { marginTop: 40, marginBottom: 20, width: 40, height: 40, justifyContent: 'center' },
  title: { fontSize: 28, fontWeight: '800', color: COLORS.slate900, marginBottom: 8 },
  subtitle: { fontSize: 16, color: COLORS.slate500, marginBottom: 32 },
  form: { gap: 4 },
  label: { fontSize: 14, fontWeight: '600', color: COLORS.slate700, marginLeft: 4, marginTop: 14, marginBottom: 6 },
  inputContainer: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.white,
    borderWidth: 1.5, borderColor: `${COLORS.slate400}4d`, borderRadius: 12,
    paddingHorizontal: 16, height: 56, ...SHADOWS.small,
  },
  inputSuccess: { borderColor: COLORS.green600 },
  inputError:   { borderColor: '#ef4444' },
  input: { flex: 1, fontSize: 16, color: COLORS.slate900, marginLeft: 12 },
  errorHint: { fontSize: 12, color: '#ef4444', marginTop: 4, marginLeft: 4, fontWeight: '500' },
  zoneGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  zoneChip: {
    paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10,
    backgroundColor: COLORS.white, borderWidth: 1, borderColor: `${COLORS.primary}33`,
  },
  zoneChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  zoneChipText: { fontSize: 13, fontWeight: '600', color: COLORS.slate700 },
  registerBtn: {
    backgroundColor: COLORS.primary, height: 56, borderRadius: 12,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, marginTop: 32, ...SHADOWS.large,
  },
  btnText: { color: COLORS.white, fontSize: 16, fontWeight: '700' },
  // New styles for added fields
  genderRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  genderChip: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 12, borderRadius: 10, backgroundColor: COLORS.white,
    borderWidth: 1, borderColor: `${COLORS.primary}33`,
  },
  genderChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  genderChipText: { fontSize: 13, fontWeight: '600', color: COLORS.slate700 },
  licenseSection: { marginTop: 4 },
  licenseButtons: { flexDirection: 'row', gap: 12 },
  licenseBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    height: 52, backgroundColor: COLORS.white, borderRadius: 12,
    borderWidth: 1.5, borderColor: `${COLORS.primary}4d`, borderStyle: 'dashed',
  },
  licenseBtnText: { fontSize: 14, fontWeight: '600', color: COLORS.primary },
  licensePreview: { position: 'relative', alignItems: 'center' },
  licenseImage: { width: '100%', height: 150, borderRadius: 12, resizeMode: 'cover' },
  removeLicenseBtn: {
    position: 'absolute', top: 8, right: 8, backgroundColor: '#ef4444',
    width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
  },
});
