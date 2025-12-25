import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Dimensions,
  Animated,
  PanResponder,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@navigation/AppNavigator';
import type { Trip, TripPlace, TripRoute } from '@types';
import { useAuth } from '@contexts/AuthContext';
import ApiService from '@services/api/ApiService';
import CompactTripCard from '@components/CompactTripCard';
import LoadingSpinner from '@components/LoadingSpinner';
import HomeMapView from '@components/HomeMapView';
import { useTheme } from '@theme';
import Icon from 'react-native-vector-icons/MaterialIcons';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');
const MAP_HEIGHT = SCREEN_HEIGHT * 0.60; // 60% of screen for map

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

/**
 * TripsScreen - Displays user's trips
 */
export default function TripsScreen() {
  const navigation = useNavigation<NavigationProp>();
  const { user } = useAuth();
  const { colors } = useTheme();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [allPlaces, setAllPlaces] = useState<TripPlace[]>([]);
  const [allRoutes, setAllRoutes] = useState<TripRoute[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const minModalHeight = SCREEN_HEIGHT * 0.25; // 25% for bottom modal (same as home screen)
  const maxModalHeight = SCREEN_HEIGHT * 0.80; // 80% max
  const [modalHeight, setModalHeight] = useState(minModalHeight);
  const animatedHeight = useRef(new Animated.Value(minModalHeight)).current;

  useEffect(() => {
    if (user) {
      loadTrips();
    } else {
      setLoading(false);
    }
  }, [user]);

  const loadTrips = async () => {
    try {
      const userTrips = await ApiService.getUserTrips();
      
      // Sort by date descending (newest first)
      const sorted = userTrips.sort((a, b) => {
        const aTime = new Date(a.createdAt).getTime();
        const bTime = new Date(b.createdAt).getTime();
        return bTime - aTime; // Descending
      });
      
      setTrips(sorted);

      // Load places and routes for all trips
      const placesPromises = sorted.map(trip => 
        ApiService.getTripPlaces(trip.tripId).catch(() => [])
      );
      const routesPromises = sorted.map(trip => 
        ApiService.getTripRoutes(trip.tripId).catch(() => [])
      );

      const [placesResults, routesResults] = await Promise.all([
        Promise.all(placesPromises),
        Promise.all(routesPromises),
      ]);

      // Flatten all places and routes
      const flattenedPlaces = placesResults.flat();
      const flattenedRoutes = routesResults.flat();

      setAllPlaces(flattenedPlaces);
      setAllRoutes(flattenedRoutes);
    } catch (error) {
      console.error('Failed to load trips:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadTrips();
  };

  const handleTripPress = (tripId: string) => {
    navigation.navigate('TripDetail', { tripId });
  };

  const handleNewTrip = () => {
    navigation.navigate('NewTrip');
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: (evt) => {
        // Make the entire top portion of modal draggable (larger area)
        const startY = evt.nativeEvent.pageY;
        const currentHeight = (animatedHeight as any)._value || minModalHeight;
        const modalTop = SCREEN_HEIGHT - currentHeight;
        // Increased drag area to 100px for easier dragging
        return startY >= modalTop && startY <= modalTop + 100;
      },
      onMoveShouldSetPanResponder: (_, gestureState) => {
        // Lower threshold for easier drag detection
        return Math.abs(gestureState.dy) > 3;
      },
      onPanResponderGrant: (evt) => {
        // Stop any ongoing animations and store the initial height immediately
        const currentValue = (animatedHeight as any)._value || minModalHeight;
        (animatedHeight as any)._offset = currentValue;
        animatedHeight.stopAnimation();
      },
      onPanResponderMove: (_, gestureState) => {
        // Get the initial height from when drag started
        let initialHeight = (animatedHeight as any)._offset;
        if (initialHeight === undefined) {
          initialHeight = (animatedHeight as any)._value || minModalHeight;
          (animatedHeight as any)._offset = initialHeight;
        }
        
        // Calculate new height based on drag
        // Dragging down (positive dy) decreases height
        // Dragging up (negative dy) increases height
        const heightDelta = -gestureState.dy;
        const newHeight = Math.max(
          minModalHeight,
          Math.min(maxModalHeight, initialHeight + heightDelta)
        );
        
        // Update height directly for smooth real-time feedback
        animatedHeight.setValue(newHeight);
      },
      onPanResponderRelease: (_, gestureState) => {
        // Clear the offset
        const currentHeight = (animatedHeight as any)._value || minModalHeight;
        (animatedHeight as any)._offset = undefined;
        
        // Determine target height - allow free positioning
        const velocity = gestureState.vy;
        const dragDistance = Math.abs(gestureState.dy);
        
        let targetHeight: number;
        
        // Only snap to min/max if there's significant velocity (fast swipe)
        // Otherwise, keep it at the current position for free placement
        if (Math.abs(velocity) > 0.8) {
          // Fast swipe - snap to min or max based on direction
          if (velocity < 0) {
            // Swiping up fast - maximize
            targetHeight = maxModalHeight;
          } else {
            // Swiping down fast - minimize
            targetHeight = minModalHeight;
          }
        } else if (dragDistance < 10) {
          // Very small movement - keep current position
          targetHeight = currentHeight;
        } else {
          // Normal drag - keep at current position (free placement)
          targetHeight = currentHeight;
        }
        
        // Clamp height to ensure it's within bounds
        targetHeight = Math.max(
          minModalHeight,
          Math.min(maxModalHeight, targetHeight)
        );
        
        // Update state to reflect current position
        setModalHeight(targetHeight);
        
        // Only animate if we're snapping, otherwise keep current position
        if (Math.abs(velocity) > 0.8) {
          // Smooth spring animation for snapping
          Animated.spring(animatedHeight, {
            toValue: targetHeight,
            useNativeDriver: false,
            tension: 80,
            friction: 9,
            velocity: velocity * 0.2,
          }).start();
        } else {
          // Smooth transition for free placement
          Animated.timing(animatedHeight, {
            toValue: targetHeight,
            duration: 150,
            useNativeDriver: false,
          }).start();
        }
      },
    })
  ).current;

  if (loading) {
    return <LoadingSpinner />;
  }

  if (!user) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>My Trips</Text>
        </View>
        <View style={styles.emptyContainer}>
          <Icon name="lock" size={64} color={colors.textTertiary} />
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>Sign in required</Text>
          <Text style={[styles.emptySubtext, { color: colors.textTertiary }]}>
            Please sign in to view and manage your trips
          </Text>
          <TouchableOpacity
            style={[styles.signInButton, { backgroundColor: colors.primary }]}
            onPress={() => navigation.navigate('Auth')}
          >
            <Icon name="login" size={24} color="#fff" />
            <Text style={styles.signInButtonText}>Sign In</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Map Section - Full height, modal overlays */}
      <View style={[styles.mapContainer, { height: SCREEN_HEIGHT }]}>
        <HomeMapView 
          routes={allRoutes} 
          places={allPlaces}
          trips={[]}
          height={SCREEN_HEIGHT}
        />
        
        {/* Header Overlay */}
        <View style={styles.headerOverlay}>
          <View style={styles.headerContent}>
            <Text style={styles.headerTitle}>My Trips</Text>
            <TouchableOpacity
              style={[styles.addButton, { backgroundColor: colors.primary }]}
              onPress={handleNewTrip}
            >
              <Icon name="add" size={18} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Trip Cards Modal - Swipeable, positioned absolutely at bottom */}
      <Animated.View
        style={[
          styles.modalContainer,
          {
            height: animatedHeight,
            backgroundColor: '#424242',
          },
        ]}
      >
        {/* Drag Handle */}
        <View style={styles.dragHandle} {...panResponder.panHandlers}>
          <View style={[styles.dragHandleBar, { backgroundColor: colors.border }]} />
        </View>

        {trips.length > 0 ? (
          <FlatList
            style={{ flex: 1 }}
            data={trips}
            keyExtractor={(item) => item.tripId}
            renderItem={({ item }) => (
              <CompactTripCard trip={item} onPress={() => handleTripPress(item.tripId)} />
            )}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.cardsList}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
            }
          />
        ) : (
          <View style={[styles.emptyContainer, { backgroundColor: '#424242' }]}>
            <Icon name="map" size={48} color={colors.textTertiary} />
            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No trips yet</Text>
            <Text style={[styles.emptySubtext, { color: colors.textTertiary }]}>
              Start your first adventure and create beautiful travel stories
            </Text>
            <TouchableOpacity style={[styles.newTripButton, { backgroundColor: colors.primary }]} onPress={handleNewTrip}>
              <Icon name="add" size={24} color="#fff" />
              <Text style={styles.newTripButtonText}>Create Your First Trip</Text>
            </TouchableOpacity>
          </View>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  mapContainer: {
    position: 'relative',
    width: '100%',
  },
  headerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingTop: 20,
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#fff',
  },
  addButton: {
    width: 32,
    height: 32,
    borderRadius: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#424242',
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    overflow: 'hidden',
    zIndex: 10,
  },
  dragHandle: {
    alignItems: 'center',
    paddingVertical: 12,
    minHeight: 40,
  },
  dragHandleBar: {
    width: 40,
    height: 4,
    borderRadius: 0,
  },
  cardsList: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 16,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
    backgroundColor: '#424242',
  },
  emptyText: {
    fontSize: 20,
    fontWeight: '600',
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 24,
  },
  newTripButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 0,
    gap: 8,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  newTripButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  signInButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 0,
    gap: 8,
    marginTop: 16,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  signInButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});

