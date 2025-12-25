import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { useTheme } from '@theme';

interface CardProps {
  children: React.ReactNode;
  style?: ViewStyle;
  elevation?: number;
}

/**
 * Card - Clean card component for inner screens
 */
export default function Card({ children, style, elevation = 2 }: CardProps) {
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          shadowColor: colors.isDark ? '#000' : '#000',
          shadowOffset: { width: 0, height: elevation },
          shadowOpacity: colors.isDark ? 0.3 : 0.1,
          shadowRadius: elevation * 2,
          elevation: elevation,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    padding: 16,
    marginVertical: 8,
    marginHorizontal: 16,
    borderWidth: 1,
  },
});

