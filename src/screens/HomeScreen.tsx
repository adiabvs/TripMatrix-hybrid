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
import TripMarkerPopup from '@components/TripMarkerPopup';
import { useTheme } from '@theme';
import Icon from 'react-native-vector-icons/MaterialIcons';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');
const MAP_HEIGHT = SCREEN_HEIGHT * 0.75; // 75% of screen for map

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

/**
 * HomeScreen - Dashboard with map view and horizontal trip cards
 */
export default function HomeScreen() {
  const navigation = useNavigation<NavigationProp>();
  const { user } = useAuth();
  const { colors } = useTheme();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [allPlaces, setAllPlaces] = useState<TripPlace[]>([]);
  const [allRoutes, setAllRoutes] = useState<TripRoute[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedTrip, setSelectedTrip] = useState<Trip | null>(null);
  const [selectedMarkerCoords, setSelectedMarkerCoords] = useState<{ lat: number; lng: number } | null>(null);
  const minModalHeight = SCREEN_HEIGHT * 0.25;
  const maxModalHeight = SCREEN_HEIGHT * 0.80; // 80% of screen height
  const [modalHeight, setModalHeight] = useState(minModalHeight);
  const animatedHeight = useRef(new Animated.Value(minModalHeight)).current;

  useEffect(() => {
    loadPublicTrips();
  }, []);

  const loadPublicTrips = async () => {
    try {
      const publicTrips = await ApiService.getPublicTrips();
      const sorted = publicTrips.sort((a, b) => {
        const aTime = new Date(a.createdAt).getTime();
        const bTime = new Date(b.createdAt).getTime();
        return bTime - aTime;
      });
      
      // Get start location for each trip from first place
      const tripsWithLocations = await Promise.all(
        sorted.map(async (trip) => {
          try {
            const places = await ApiService.getTripPlaces(trip.tripId).catch(() => []);
            if (places.length > 0 && places[0].coordinates) {
              return {
                ...trip,
                startLocationCoords: places[0].coordinates,
              } as Trip & { startLocationCoords?: { lat: number; lng: number } };
            }
          } catch (error) {
            console.error(`Failed to load places for trip ${trip.tripId}:`, error);
          }
          return trip;
        })
      );
      
      setTrips(tripsWithLocations as Trip[]);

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
      console.error('Failed to load public trips:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadPublicTrips();
  };

  const handleTripPress = (tripId: string) => {
    navigation.navigate('TripDetail', { tripId });
  };

  const handleTripMarkerClick = (trip: Trip, coords: { lat: number; lng: number }) => {
    setSelectedTrip(trip);
    setSelectedMarkerCoords(coords);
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
            tension: 90, // Higher tension for more responsive feel
            friction: 8, // Lower friction for smoother movement
            velocity: velocity * 0.2, // Better velocity continuation
          }).start();
        } else {
          // For free placement, use a subtle animation for smooth settling
          Animated.timing(animatedHeight, {
            toValue: targetHeight,
            duration: 150, // Quick settle animation
            useNativeDriver: false,
          }).start();
        }
      },
    })
  ).current;

  if (loading) {
    return <LoadingSpinner />;
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Map Section - Top 75% */}
      <View style={[styles.mapContainer, { height: MAP_HEIGHT }]}>
        <HomeMapView 
          routes={allRoutes} 
          places={allPlaces}
          trips={trips}
          onTripMarkerClick={handleTripMarkerClick}
          height={MAP_HEIGHT}
        />
        
        {/* Header Overlay */}
        <View style={styles.headerOverlay}>
          <View style={styles.headerContent}>
            <Text style={styles.headerTitle}>
              Explore the world
            </Text>
            {!user && (
              <TouchableOpacity
                style={[styles.signInButton, { backgroundColor: colors.primary }]}
                onPress={() => navigation.navigate('Auth')}
              >
                <Icon name="login" size={18} color="#fff" />
                <Text style={styles.signInButtonText}>Sign In</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Trip Marker Popup - Positioned at top center, less distracting */}
        {selectedTrip && (
          <View style={styles.popupContainer}>
            <TripMarkerPopup
              trip={selectedTrip}
              onPress={() => {
                handleTripPress(selectedTrip.tripId);
                setSelectedTrip(null);
                setSelectedMarkerCoords(null);
              }}
              onClose={() => {
                setSelectedTrip(null);
                setSelectedMarkerCoords(null);
              }}
            />
          </View>
        )}
      </View>

      {/* Trip Cards Modal - Swipeable */}
      <Animated.View
        style={[
          styles.modalContainer,
          {
            height: animatedHeight,
            backgroundColor: '#424242', // Dark grey same as menu - ensure it's always dark
          },
        ]}
      >
        {/* Drag Handle */}
        <View style={styles.dragHandle} {...panResponder.panHandlers}>
          <View style={[styles.dragHandleBar, { backgroundColor: colors.border }]} />
        </View>

        {trips.length > 0 ? (
          <FlatList
            style={{ flex: 1, backgroundColor: '#424242' }}
            data={trips}
            keyExtractor={(item) => item.tripId}
            renderItem={({ item }) => (
              <CompactTripCard 
                trip={item} 
                onPress={() => handleTripPress(item.tripId)} 
              />
            )}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.cardsList}
            refreshControl={
              <RefreshControl 
                refreshing={refreshing} 
                onRefresh={onRefresh} 
                tintColor={colors.primary}
              />
            }
          />
        ) : (
          <View style={[styles.emptyContainer, { backgroundColor: '#424242' }]}>
            <Icon name="explore" size={48} color={colors.textTertiary} />
            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
              No trips available
            </Text>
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
  popupContainer: {
    position: 'absolute',
    top: 60,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 1000,
    paddingHorizontal: 16,
  },
  mapPlaceholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  mapPlaceholderText: {
    marginTop: 12,
    fontSize: 14,
    fontWeight: '500',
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
    alignItems: 'flex-start',
  },
  headerTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#fff',
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  signInButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 0,
    gap: 6,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  signInButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  modalContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#424242', // Dark grey - ensure consistent background
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    overflow: 'hidden', // Ensure content doesn't show outside bounds
  },
  dragHandle: {
    alignItems: 'center',
    paddingVertical: 12, // Increased padding for larger touch area
    minHeight: 40, // Minimum touch area for easier dragging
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
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    textAlign: 'center',
  },
});

