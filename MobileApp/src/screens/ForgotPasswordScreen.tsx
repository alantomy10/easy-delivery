import React, { useState, useRef } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  KeyboardAvoidingView, Platform, ScrollView, Alert, ActivityIndicator
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '../constants/theme';
import { request } from '../services/api';

type Step = 'email' | 'reset';

export default function ForgotPasswordScreen({ navigation }: any) {
  const [step, setStep] = useState<Step>('email');

  // Step 1 — email
  const [email, setEmail] = useState('');

  // Step 2 — OTP + new password
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const otpRefs = useRef<Array<TextInput | null>>([]);

  const [loading, setLoading] = useState(false);

  // ── Step 1: Send OTP ─────────────────────────────────────────────────────
  const handleSendOtp = async () => {
    if (!email.trim()) { Alert.alert('Required', 'Please enter your email address.'); return; }
    setLoading(true);
    try {
      await request('/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      setStep('reset');
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to send reset code.');
    } finally {
      setLoading(false);
    }
  };

  // ── OTP input helpers ────────────────────────────────────────────────────
  const handleOtpChange = (value: string, index: number) => {
    const next = [...otp];
    next[index] = value;
    setOtp(next);
    if (value && index < 5) otpRefs.current[index + 1]?.focus();
  };

  const handleOtpKey = (e: any, index: number) => {
    if (e.nativeEvent.key === 'Backspace' && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  // ── Step 2: Reset Password ───────────────────────────────────────────────
  const handleReset = async () => {
    const code = otp.join('');
    if (code.length < 6)   { Alert.alert('Incomplete', 'Please enter the 6-digit code.'); return; }
    if (!newPassword)       { Alert.alert('Required', 'Please enter a new password.'); return; }
    if (newPassword.length < 8) { Alert.alert('Weak Password', 'Password must be at least 8 characters.'); return; }
    if (!/^[A-Z]/.test(newPassword)) { Alert.alert('Password Rule', 'Password must start with a capital letter.'); return; }
    if (newPassword !== confirmPassword) { Alert.alert('Mismatch', 'Passwords do not match.'); return; }

    setLoading(true);
    try {
      await request('/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim().toLowerCase(), otp: code, new_password: newPassword }),
      });
      Alert.alert('✅ Password Reset!', 'Your password has been updated. Please log in with your new password.', [
        { text: 'Go to Login', onPress: () => navigation.navigate('Login') },
      ]);
    } catch (err: any) {
      Alert.alert('Failed', err.message || 'Invalid or expired code.');
    } finally {
      setLoading(false);
    }
  };

  // ── Render ───────────────────────────────────────────────────────────────
  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">

        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <MaterialIcons name="arrow-back" size={24} color={COLORS.slate700} />
        </TouchableOpacity>

        {/* Header */}
        <View style={styles.iconCircle}>
          <MaterialIcons name={step === 'email' ? 'lock-reset' : 'mark-email-read'} size={36} color={COLORS.primary} />
        </View>
        <Text style={styles.title}>
          {step === 'email' ? 'Forgot Password' : 'Reset Password'}
        </Text>
        <Text style={styles.subtitle}>
          {step === 'email'
            ? 'Enter your email and we\'ll send a 6-digit reset code.'
            : `Enter the code sent to ${email} and choose a new password.`}
        </Text>

        {/* ── STEP 1: Email ── */}
        {step === 'email' && (
          <View style={styles.card}>
            <Text style={styles.label}>Email Address</Text>
            <View style={styles.inputRow}>
              <MaterialIcons name="email" size={20} color={COLORS.slate400} />
              <TextInput
                style={styles.input}
                placeholder="your@email.com"
                placeholderTextColor={COLORS.slate400}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoFocus
              />
            </View>

            <TouchableOpacity
              style={[styles.primaryBtn, loading && { opacity: 0.7 }]}
              onPress={handleSendOtp}
              disabled={loading}
            >
              {loading
                ? <ActivityIndicator color={COLORS.white} />
                : <>
                    <MaterialIcons name="send" size={18} color={COLORS.white} />
                    <Text style={styles.primaryBtnText}>Send Reset Code</Text>
                  </>
              }
            </TouchableOpacity>
          </View>
        )}

        {/* ── STEP 2: OTP + New Password ── */}
        {step === 'reset' && (
          <View style={styles.card}>
            {/* OTP boxes */}
            <Text style={styles.label}>6-Digit Code</Text>
            <View style={styles.otpRow}>
              {otp.map((digit, i) => (
                <TextInput
                  key={i}
                  ref={ref => { otpRefs.current[i] = ref; }}
                  style={[styles.otpBox, digit && styles.otpBoxFilled]}
                  value={digit}
                  onChangeText={v => handleOtpChange(v.slice(-1), i)}
                  onKeyPress={e => handleOtpKey(e, i)}
                  keyboardType="number-pad"
                  maxLength={1}
                  selectTextOnFocus
                />
              ))}
            </View>

            <TouchableOpacity onPress={() => { setStep('email'); setOtp(['','','','','','']); }}>
              <Text style={styles.resendLink}>Didn't get the code? Go back and resend</Text>
            </TouchableOpacity>

            {/* New Password */}
            <Text style={[styles.label, { marginTop: 20 }]}>New Password</Text>
            <View style={styles.inputRow}>
              <MaterialIcons name="lock-outline" size={20} color={COLORS.slate400} />
              <TextInput
                style={styles.input}
                placeholder="Password123"
                placeholderTextColor={COLORS.slate400}
                value={newPassword}
                onChangeText={setNewPassword}
                secureTextEntry={!showPw}
              />
              <TouchableOpacity onPress={() => setShowPw(p => !p)}>
                <MaterialIcons name={showPw ? 'visibility' : 'visibility-off'} size={20} color={COLORS.slate400} />
              </TouchableOpacity>
            </View>

            {/* Confirm Password */}
            <Text style={[styles.label, { marginTop: 12 }]}>Confirm Password</Text>
            <View style={[
              styles.inputRow,
              confirmPassword.length > 0 && {
                borderColor: confirmPassword === newPassword ? COLORS.green600 : '#ef4444'
              }
            ]}>
              <MaterialIcons name="lock" size={20} color={COLORS.slate400} />
              <TextInput
                style={styles.input}
                placeholder="Re-enter password"
                placeholderTextColor={COLORS.slate400}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry={!showPw}
              />
              {confirmPassword.length > 0 && (
                <MaterialIcons
                  name={confirmPassword === newPassword ? 'check-circle' : 'cancel'}
                  size={18}
                  color={confirmPassword === newPassword ? COLORS.green600 : '#ef4444'}
                />
              )}
            </View>

            <TouchableOpacity
              style={[styles.primaryBtn, { marginTop: 24 }, loading && { opacity: 0.7 }]}
              onPress={handleReset}
              disabled={loading}
            >
              {loading
                ? <ActivityIndicator color={COLORS.white} />
                : <>
                    <MaterialIcons name="lock-open" size={18} color={COLORS.white} />
                    <Text style={styles.primaryBtnText}>Reset Password</Text>
                  </>
              }
            </TouchableOpacity>
          </View>
        )}

        <TouchableOpacity onPress={() => navigation.navigate('Login')} style={styles.loginLink}>
          <Text style={styles.loginLinkText}>Back to Login</Text>
        </TouchableOpacity>

      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.backgroundLight },
  scroll: { padding: 24, paddingBottom: 48 },
  backBtn: { marginTop: 40, marginBottom: 16, width: 40, height: 40, justifyContent: 'center' },
  iconCircle: {
    width: 72, height: 72, borderRadius: 36, backgroundColor: COLORS.primaryLight,
    alignItems: 'center', justifyContent: 'center', marginBottom: 20, alignSelf: 'center',
  },
  title: { fontSize: 26, fontWeight: '800', color: COLORS.slate900, textAlign: 'center' },
  subtitle: { fontSize: 14, color: COLORS.slate500, textAlign: 'center', marginTop: 8, lineHeight: 20, marginBottom: 28 },
  card: { backgroundColor: COLORS.white, borderRadius: 16, padding: 20, ...SHADOWS.medium },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.slate700, marginBottom: 8 },
  inputRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.slate50,
    borderWidth: 1.5, borderColor: COLORS.slate200, borderRadius: 12,
    paddingHorizontal: 14, height: 52, gap: 10, marginBottom: 4,
  },
  input: { flex: 1, fontSize: 15, color: COLORS.slate900 },
  otpRow: { flexDirection: 'row', gap: 8, justifyContent: 'center', marginBottom: 12 },
  otpBox: {
    width: 46, height: 54, borderRadius: 12, borderWidth: 1.5, borderColor: COLORS.slate200,
    textAlign: 'center', fontSize: 22, fontWeight: '700', color: COLORS.slate900,
    backgroundColor: COLORS.slate50,
  },
  otpBoxFilled: { borderColor: COLORS.primary, backgroundColor: COLORS.primaryLight },
  resendLink: { fontSize: 12, color: COLORS.primary, fontWeight: '500', textAlign: 'center', marginBottom: 4 },
  primaryBtn: {
    backgroundColor: COLORS.primary, height: 54, borderRadius: 12,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, marginTop: 16, ...SHADOWS.large,
  },
  primaryBtnText: { color: COLORS.white, fontSize: 16, fontWeight: '700' },
  loginLink: { marginTop: 24, alignItems: 'center' },
  loginLinkText: { fontSize: 14, color: COLORS.primary, fontWeight: '600' },
});
