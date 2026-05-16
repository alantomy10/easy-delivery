import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { COLORS } from '../constants/theme';

interface SplashScreenProps {
  onFinish: () => void;
}

export default function SplashScreen({ onFinish }: SplashScreenProps) {
  const progress = useRef(new Animated.Value(0)).current;
  const fadeIn = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fadeIn, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }).start();

    Animated.timing(progress, {
      toValue: 1,
      duration: 2500,
      useNativeDriver: false,
    }).start(() => {
      onFinish();
    });
  }, []);

  const progressWidth = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.content, { opacity: fadeIn }]}>
        {/* Logo */}
        <View style={styles.logoContainer}>
          <View style={styles.logoCircle}>
            <MaterialIcons name="local-shipping" size={48} color={COLORS.white} />
          </View>
          <View style={styles.dotsRow}>
            <View style={[styles.dot, { width: 32, backgroundColor: COLORS.primary }]} />
            <View style={[styles.dot, { width: 16, backgroundColor: `${COLORS.primary}80` }]} />
            <View style={[styles.dot, { width: 8, backgroundColor: `${COLORS.primary}33` }]} />
          </View>
        </View>

        {/* Branding */}
        <Text style={styles.title}>
          Logistics<Text style={styles.titleAccent}>Go</Text>
        </Text>
        <Text style={styles.subtitle}>Reliable • Fast • Everywhere</Text>

        {/* Progress */}
        <View style={styles.progressSection}>
          <View style={styles.progressHeader}>
            <Text style={styles.progressText}>Initializing secure routes...</Text>
          </View>
          <View style={styles.progressTrack}>
            <Animated.View style={[styles.progressBar, { width: progressWidth }]} />
          </View>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <MaterialIcons name="shield" size={14} color={COLORS.slate400} />
          <Text style={styles.footerText}>GLOBAL DELIVERY STANDARDS</Text>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.backgroundLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    alignItems: 'center',
    width: '100%',
    maxWidth: 400,
    paddingHorizontal: 24,
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 32,
  },
  logoCircle: {
    backgroundColor: COLORS.primary,
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dot: {
    height: 4,
    borderRadius: 2,
  },
  title: {
    fontSize: 42,
    fontWeight: '700',
    color: COLORS.slate900,
    letterSpacing: -1,
  },
  titleAccent: {
    color: COLORS.primary,
  },
  subtitle: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.slate500,
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginTop: 8,
  },
  progressSection: {
    width: '80%',
    marginTop: 64,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  progressText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.slate900,
  },
  progressTrack: {
    height: 6,
    backgroundColor: COLORS.slate200,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    backgroundColor: COLORS.primary,
    borderRadius: 3,
  },
  footer: {
    marginTop: 96,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  footerText: {
    fontSize: 10,
    fontWeight: '500',
    color: COLORS.slate400,
    letterSpacing: 2,
  },
});
