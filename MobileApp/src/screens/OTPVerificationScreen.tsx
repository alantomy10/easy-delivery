import React, { useState, useRef } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '../constants/theme';
import { useAuth } from '../store/authStore';
import { request } from '../services/api';

export default function OTPVerificationScreen({ route, navigation }: any) {
  const { email } = route.params;
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const inputs = useRef<Array<TextInput | null>>([]);
  const { signIn } = useAuth();

  const handleOtpChange = (value: string, index: number) => {
    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);

    // Auto-advance
    if (value && index < 5) {
      inputs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (e: any, index: number) => {
    if (e.nativeEvent.key === 'Backspace' && !otp[index] && index > 0) {
      inputs.current[index - 1]?.focus();
    }
  };

  const submitOtp = async () => {
    const code = otp.join('');
    if (code.length !== 6) { return; }

    setLoading(true);
    try {
      const res = await request<any>('/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ email, otp: code })
      });
      
      Alert.alert('Success!', res.message || 'Your agent account has been created.', [
        { text: 'OK', onPress: () => navigation.navigate('Login') }
      ]);
    } catch (err: any) {
      Alert.alert('Verification Failed', err.message);
      setOtp(['', '', '', '', '', '']);
      inputs.current[0]?.focus();
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.content}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <MaterialIcons name="arrow-back" size={24} color={COLORS.slate700} />
        </TouchableOpacity>

        <View style={styles.iconCircle}>
          <MaterialIcons name="mark-email-read" size={40} color={COLORS.primary} />
        </View>

        <Text style={styles.title}>Check your email</Text>
        <Text style={styles.subtitle}>We sent a 6-digit verification code to{"\n"}<Text style={{fontWeight: '700', color: COLORS.slate700}}>{email}</Text></Text>

        <View style={styles.otpContainer}>
          {otp.map((digit, i) => (
            <TextInput
              key={i}
              ref={ref => { inputs.current[i] = ref; }}
              style={[styles.otpInput, digit ? styles.otpInputFilled : null]}
              value={digit}
              onChangeText={(v) => handleOtpChange(v, i)}
              onKeyPress={(e) => handleKeyPress(e, i)}
              keyboardType="number-pad"
              maxLength={1}
              selectTextOnFocus
            />
          ))}
        </View>

        <TouchableOpacity 
          style={[styles.verifyBtn, (otp.join('').length < 6 || loading) && { opacity: 0.5 }]} 
          onPress={submitOtp} 
          disabled={otp.join('').length < 6 || loading}
        >
          <Text style={styles.btnText}>{loading ? 'Verifying...' : 'Verify & Login'}</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.backgroundLight },
  content: { flex: 1, padding: 24, paddingTop: 60 },
  backBtn: { marginBottom: 32, width: 40, height: 40 },
  iconCircle: { width: 80, height: 80, borderRadius: 40, backgroundColor: COLORS.primaryLight, justifyContent: 'center', alignItems: 'center', marginBottom: 24 },
  title: { fontSize: 28, fontWeight: '800', color: COLORS.slate900, marginBottom: 8 },
  subtitle: { fontSize: 16, color: COLORS.slate500, marginBottom: 40, lineHeight: 24 },
  otpContainer: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 40 },
  otpInput: { width: 48, height: 56, borderWidth: 2, borderColor: `${COLORS.slate400}33`, borderRadius: 12, backgroundColor: COLORS.white, fontSize: 24, fontWeight: '700', color: COLORS.slate900, textAlign: 'center', ...SHADOWS.small },
  otpInputFilled: { borderColor: COLORS.primary },
  verifyBtn: { backgroundColor: COLORS.primary, height: 56, borderRadius: 12, alignItems: 'center', justifyContent: 'center', ...SHADOWS.large },
  btnText: { color: COLORS.white, fontSize: 16, fontWeight: '700' },
});
