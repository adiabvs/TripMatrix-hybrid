import React, { useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Dimensions,
} from 'react-native';
import { useTheme } from '@theme';

const { width, height } = Dimensions.get('window');

interface SplashScreenProps {
  onFinish: () => void;
}

/**
 * SplashScreen - Blurred globe/landmarks background
 */
export default function SplashScreen({ onFinish }: SplashScreenProps) {
  const { colors } = useTheme();
  const fadeAnim = new Animated.Value(0);
  const scaleAnim = new Animated.Value(0.8);

  useEffect(() => {
    // Fade in animation
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 1000,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 50,
        friction: 7,
        useNativeDriver: true,
      }),
    ]).start();

    // Auto finish after 2 seconds
    const timer = setTimeout(() => {
      onFinish();
    }, 2000);

    return () => clearTimeout(timer);
  }, []);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Background with blurred globe/landmarks effect */}
      <View style={styles.backgroundContainer}>
        {/* Simulated blurred globe using gradients and circles */}
        <View style={[styles.globeContainer, { backgroundColor: colors.mapBackground }]}>
          {/* Globe circles */}
          <Animated.View
            style={[
              styles.globeCircle1,
              {
                backgroundColor: colors.primary,
                opacity: 0.3,
                transform: [{ scale: scaleAnim }],
              },
            ]}
          />
          <Animated.View
            style={[
              styles.globeCircle2,
              {
                backgroundColor: colors.secondary,
                opacity: 0.2,
                transform: [{ scale: scaleAnim }],
              },
            ]}
          />
          {/* Landmark shapes */}
          <Animated.View
            style={[
              styles.landmark1,
              {
                backgroundColor: colors.primaryLight,
                opacity: 0.25,
                transform: [{ scale: scaleAnim }],
              },
            ]}
          />
          <Animated.View
            style={[
              styles.landmark2,
              {
                backgroundColor: colors.secondaryLight,
                opacity: 0.2,
                transform: [{ scale: scaleAnim }],
              },
            ]}
          />
        </View>
      </View>

      {/* Content */}
      <Animated.View
        style={[
          styles.content,
          {
            opacity: fadeAnim,
            transform: [{ scale: scaleAnim }],
          },
        ]}
      >
        <View style={[styles.logoContainer, { backgroundColor: colors.surface }]}>
          <Text style={[styles.logoText, { color: colors.primary }]}>TM</Text>
        </View>
        <Text style={[styles.title, { color: colors.text }]}>TripMatrix</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Your Travel Companion
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backgroundContainer: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    overflow: 'hidden',
  },
  globeContainer: {
    position: 'absolute',
    width: width * 1.5,
    height: width * 1.5,
    borderRadius: width * 0.75,
    top: height * 0.2,
    left: -width * 0.25,
  },
  globeCircle1: {
    position: 'absolute',
    width: width * 0.8,
    height: width * 0.8,
    borderRadius: width * 0.4,
    top: '20%',
    left: '20%',
  },
  globeCircle2: {
    position: 'absolute',
    width: width * 0.6,
    height: width * 0.6,
    borderRadius: width * 0.3,
    top: '30%',
    left: '30%',
  },
  landmark1: {
    position: 'absolute',
    width: 40,
    height: 80,
    borderRadius: 20,
    top: '50%',
    right: '30%',
  },
  landmark2: {
    position: 'absolute',
    width: 60,
    height: 60,
    borderRadius: 30,
    bottom: '20%',
    left: '40%',
  },
  content: {
    alignItems: 'center',
    zIndex: 10,
  },
  logoContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  logoText: {
    fontSize: 48,
    fontWeight: '700',
  },
  title: {
    fontSize: 36,
    fontWeight: '700',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 18,
    fontWeight: '400',
  },
});

