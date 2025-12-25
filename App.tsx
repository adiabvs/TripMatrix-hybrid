import React, { useState } from 'react';
import { StatusBar, useColorScheme } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { AuthProvider, useAuth } from './src/contexts/AuthContext';
import AppNavigator from './src/navigation/AppNavigator';
import SyncService from './src/services/sync/SyncService';
import ApiService from './src/services/api/ApiService';
import SplashScreen from './src/components/SplashScreen';
import { useTheme } from './src/theme';

/**
 * App Content - Handles token updates
 */
function AppContent() {
  const { user, getIdToken } = useAuth();
  const [showSplash, setShowSplash] = useState(true);

  // Update API service token when user changes
  React.useEffect(() => {
    const updateToken = async () => {
      if (user) {
        try {
          const token = await getIdToken();
          ApiService.setToken(token);
        } catch (error) {
          console.error('Failed to get token:', error);
          ApiService.setToken(null);
        }
      } else {
        ApiService.setToken(null);
      }
    };

    updateToken();
  }, [user, getIdToken]);

  // Initialize sync service (it will auto-sync when online)
  React.useEffect(() => {
    // Sync service automatically listens to network changes
    // and syncs when connection is restored
    SyncService.sync();
  }, []);

  if (showSplash) {
    return <SplashScreen onFinish={() => setShowSplash(false)} />;
  }

  return <AppNavigator />;
}

/**
 * Main App Component
 */
export default function App() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AuthProvider>
        <StatusBar 
          barStyle={isDark ? "light-content" : "dark-content"} 
          backgroundColor={isDark ? "#0a1929" : "#fff"} 
        />
        <AppContent />
      </AuthProvider>
    </GestureHandlerRootView>
  );
}

