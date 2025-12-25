import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@navigation/AppNavigator';
import { useAuth } from '@contexts/AuthContext';
import { useTheme } from '@theme';
import GradientBackground from '@components/GradientBackground';
import Icon from 'react-native-vector-icons/MaterialIcons';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

/**
 * AuthScreen - Sign in screen
 */
export default function AuthScreen() {
  const navigation = useNavigation<NavigationProp>();
  const { user, signIn } = useAuth();
  const { colors } = useTheme();
  const [loading, setLoading] = useState(false);

  // Navigate back if user is already signed in
  useEffect(() => {
    if (user) {
      navigation.goBack();
    }
  }, [user, navigation]);

  const handleSignIn = async () => {
    try {
      setLoading(true);
      await signIn();
      // Navigation will happen automatically via useEffect when user is set
    } catch (error) {
      console.error('Sign in error:', error);
      // You can show an error message here
    } finally {
      setLoading(false);
    }
  };

  return (
    <GradientBackground>
      <View style={styles.container}>
        <View style={styles.content}>
          {/* Logo with blurred background effect */}
          <View style={[styles.logoContainer, { backgroundColor: colors.surface }]}>
            <Icon name="map" size={60} color={colors.primary} />
          </View>
          <Text style={[styles.title, { color: colors.text }]}>TripMatrix</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Track your trips, share your adventures, and split expenses
          </Text>

          <TouchableOpacity
            style={[
              styles.signInButton,
              { backgroundColor: colors.primary },
              loading && styles.signInButtonDisabled,
            ]}
            onPress={handleSignIn}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Icon name="login" size={24} color="#fff" />
                <Text style={styles.signInButtonText}>Sign in with Google</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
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
  title: {
    fontSize: 36,
    fontWeight: '700',
    marginTop: 8,
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 48,
    lineHeight: 24,
    paddingHorizontal: 20,
  },
  signInButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 12,
    gap: 12,
    minWidth: 200,
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  signInButtonDisabled: {
    opacity: 0.6,
  },
  signInButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});

