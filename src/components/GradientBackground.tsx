import React from 'react';
import { View, StyleSheet, Dimensions } from 'react-native';
import { useTheme } from '@theme';

const { width, height } = Dimensions.get('window');

interface GradientBackgroundProps {
  children?: React.ReactNode;
  style?: any;
}

/**
 * GradientBackground - Polarsteps-inspired soft gradient
 * Clean, minimal aesthetic with subtle color transitions
 */
export default function GradientBackground({ children, style }: GradientBackgroundProps) {
  const { colors } = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: colors.gradientStart }, style]}>
      {/* Soft gradient overlay - Polarsteps style */}
      <View
        style={[
          styles.gradientLayer,
          {
            backgroundColor: colors.gradientEnd,
            opacity: colors.isDark ? 0.4 : 0.3,
          },
        ]}
      />
      
      {/* Very subtle radial gradient effect */}
      <View
        style={[
          styles.radialGradient,
          {
            backgroundColor: colors.secondaryLight,
            opacity: colors.isDark ? 0.15 : 0.1,
          },
        ]}
      />
      
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    height: '100%',
    position: 'relative',
  },
  gradientLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  radialGradient: {
    position: 'absolute',
    top: -height * 0.3,
    right: -width * 0.2,
    width: width * 1.2,
    height: height * 0.8,
    borderRadius: width * 0.6,
  },
});

