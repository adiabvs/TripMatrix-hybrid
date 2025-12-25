import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Dimensions,
  FlatList,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import type { RouteProp as NavigationRouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@navigation/AppNavigator';
import type { Trip, TripPlace, TripExpense, TripRoute } from '@types';
import ApiService from '@services/api/ApiService';
import LoadingSpinner from '@components/LoadingSpinner';
import HomeMapView from '@components/HomeMapView';
import { useAuth } from '@contexts/AuthContext';
import { useTheme } from '@theme';
import { format } from 'date-fns';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { Image, Alert } from 'react-native';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');
const MAP_HEIGHT = SCREEN_HEIGHT * 0.5; // 50% of screen for map

type TripDetailRouteProp = NavigationRouteProp<RootStackParamList, 'TripDetail'>;
type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

/**
 * TripDetailScreen - Shows detailed trip information with map and steps
 */
export default function TripDetailScreen() {
  const route = useRoute<TripDetailRouteProp>();
  const navigation = useNavigation<NavigationProp>();
  const { tripId } = route.params;

  const { user, getIdToken } = useAuth();
  const { colors } = useTheme();
  const [trip, setTrip] = useState<Trip | null>(null);
  const [places, setPlaces] = useState<TripPlace[]>([]);
  const [expenses, setExpenses] = useState<TripExpense[]>([]);
  const [routes, setRoutes] = useState<TripRoute[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadTripData();
  }, [tripId]);

  // Reload when screen comes into focus (e.g., after adding a place)
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      loadTripData();
    });
    return unsubscribe;
  }, [navigation]);

  const loadTripData = async () => {
    try {
      // Try to get token if user is logged in, otherwise null (for public trips)
      let token: string | null = null;
      try {
        if (user) {
          token = await getIdToken();
        }
      } catch (error) {
        // If getting token fails, continue without token (for public trips)
        console.log('No token available, attempting to load as public trip');
      }

      const [tripData, placesData, expensesData, routesData] = await Promise.all([
        ApiService.getTrip(tripId),
        ApiService.getTripPlaces(tripId).catch(() => []),
        ApiService.getTripExpenses(tripId).catch(() => []),
        ApiService.getTripRoutes(tripId).catch(() => []),
      ]);

      setTrip(tripData);
      setPlaces(placesData.sort((a, b) => {
        const aTime = new Date(a.visitedAt).getTime();
        const bTime = new Date(b.visitedAt).getTime();
        return aTime - bTime;
      }));
      setExpenses(expensesData);
      setRoutes(routesData);
    } catch (error) {
      console.error('Failed to load trip data:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadTripData();
  };

  const handleDeleteStep = async (placeId: string) => {
    Alert.alert(
      'Delete Step',
      'Are you sure you want to delete this step? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await ApiService.deletePlace(placeId);
              // Reload trip data to reflect the deletion
              loadTripData();
            } catch (error) {
              console.error('Failed to delete step:', error);
              Alert.alert('Error', 'Failed to delete step. Please try again.');
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return <LoadingSpinner />;
  }

  if (!trip) {
    return (
      <View style={[styles.container, { backgroundColor: '#424242' }]}>
        <Text style={[styles.errorText, { color: '#fff' }]}>Trip not found</Text>
      </View>
    );
  }

  // Safely parse the date, handling invalid values
  const startDate = trip.startTime ? new Date(trip.startTime) : new Date();
  const isValidStartDate = !isNaN(startDate.getTime());
  const endDate = trip.endTime ? new Date(trip.endTime) : null;
  const isValidEndDate = endDate ? !isNaN(endDate.getTime()) : false;
  const statusColor = trip.status === 'completed' ? '#4caf50' : '#ffc107';
  const isCreator = user?.uid === trip.creatorId;
  const canEdit = isCreator || trip.participants?.some((p) => p.uid === user?.uid) || false;

  return (
    <View style={[styles.container, { backgroundColor: '#424242' }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Icon name="arrow-back" size={20} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Trip Details</Text>
        {isCreator && (
          <TouchableOpacity
            style={styles.settingsButton}
            onPress={() => navigation.navigate('TripSettings', { tripId })}
          >
            <Icon name="settings" size={20} color="#fff" />
          </TouchableOpacity>
        )}
        {!isCreator && <View style={{ width: 40 }} />}
      </View>

      {/* Map Section - 50% of screen */}
      <View style={[styles.mapContainer, { height: MAP_HEIGHT }]}>
        <HomeMapView places={places} routes={routes} height={MAP_HEIGHT} />
      </View>

      {/* Steps Section - Vertical Scroll */}
      <ScrollView
        style={styles.stepsContainer}
        contentContainerStyle={styles.stepsContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#fff" />
        }
      >
        {/* Trip Info */}
        <View style={styles.tripInfo}>
          <Text style={styles.tripTitle}>{trip.title}</Text>
          <View style={styles.tripMeta}>
            <View style={[styles.statusBadge, { backgroundColor: statusColor }]}>
              <Text style={styles.statusText}>
                {trip.status === 'completed' ? 'Completed' : 'Active'}
              </Text>
            </View>
            {isValidStartDate && (
              <Text style={styles.tripDate}>
                {format(startDate, 'MMM dd, yyyy')}
              </Text>
            )}
          </View>
          {trip.description && (
            <Text style={styles.tripDescription}>{trip.description}</Text>
          )}
        </View>

        {/* Steps List - Horizontal */}
        {places.length > 0 ? (
          <FlatList
            data={places}
            keyExtractor={(item) => item.placeId}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.stepsList}
            ListHeaderComponent={
              canEdit ? (
                <View style={styles.headerAddButtonContainer}>
                  <TouchableOpacity
                    style={styles.addStepButton}
                    onPress={() => {
                      if (!user) {
                        Alert.alert(
                          'Sign In Required',
                          'You need to sign in to add steps to a trip.',
                          [
                            { text: 'Cancel', style: 'cancel' },
                            { text: 'Sign In', onPress: () => navigation.navigate('Auth') },
                          ]
                        );
                      } else {
                        navigation.navigate('AddPlace', { tripId });
                      }
                    }}
                  >
                    <View style={styles.addStepIconContainer}>
                      <Icon name="add" size={20} color="#fff" />
                    </View>
                  </TouchableOpacity>
                  {places.length > 0 && (
                    <View style={styles.connectorLine}>
                      <View style={styles.dashDot} />
                      <View style={styles.dashDot} />
                      <View style={styles.dashDot} />
                      <View style={styles.dashDot} />
                    </View>
                  )}
                </View>
              ) : null
            }
            renderItem={({ item: place, index }) => {
              const visitedDate = new Date(place.visitedAt);
              const isValidDate = !isNaN(visitedDate.getTime());
              const isLast = index === places.length - 1;

              return (
                <View style={styles.stepWithAddButton}>
                  <View style={styles.stepCardWrapper}>
                    <TouchableOpacity
                      style={styles.stepCard}
                      onPress={() => navigation.navigate('PlaceDetail', { tripId, placeId: place.placeId })}
                    >
                    {/* Step content */}
                    <View style={styles.stepContent}>
                      {/* Images - Poker Card Style (Top 50%) */}
                      {place.imageMetadata && place.imageMetadata.length > 0 ? (
                        <View style={styles.pokerCardsContainer}>
                          {place.imageMetadata.slice(0, 3).map((img, imgIndex) => (
                            <Image
                              key={imgIndex}
                              source={{ uri: img.url }}
                              style={[
                                styles.pokerCard,
                                {
                                  zIndex: place.imageMetadata.length - imgIndex,
                                  transform: [
                                    { translateX: imgIndex * 3 },
                                    { translateY: imgIndex * -2 },
                                  ],
                                },
                              ]}
                            />
                          ))}
                          {place.imageMetadata.length > 3 && (
                            <View
                              style={[
                                styles.pokerCard,
                                styles.pokerCardOverlay,
                                {
                                  zIndex: 0,
                                  transform: [
                                    { translateX: 3 * 3 },
                                    { translateY: 3 * -2 },
                                  ],
                                },
                              ]}
                            >
                              <Text style={styles.pokerCardCount}>+{place.imageMetadata.length - 3}</Text>
                            </View>
                          )}
                        </View>
                      ) : (
                        <View style={styles.stepImagePlaceholder}>
                          <Icon name="location-on" size={20} color="#616161" />
                        </View>
                      )}
                      
                      {/* Step name */}
                      <Text style={styles.stepName} numberOfLines={1} ellipsizeMode="tail">
                        {place.name}
                      </Text>
                      
                      {/* Date and Rating in same row if both exist */}
                      <View style={styles.stepFooter}>
                        {isValidDate && (
                          <Text style={styles.stepDate} numberOfLines={1}>
                            {format(visitedDate, 'MMM dd')}
                          </Text>
                        )}
                        {place.rating && (
                          <View style={styles.stepMeta}>
                            <Icon name="star" size={8} color="#ffc107" />
                            <Text style={styles.stepMetaText}>
                              {place.rating}
                            </Text>
                          </View>
                        )}
                      </View>
                    </View>
                  </TouchableOpacity>
                  
                  {/* Delete Button */}
                  {canEdit && (
                    <TouchableOpacity
                      style={styles.deleteStepButton}
                      onPress={() => handleDeleteStep(place.placeId)}
                    >
                      <Icon name="delete" size={16} color="#fff" />
                    </TouchableOpacity>
                  )}
                  </View>
                  
                  {/* Dotted line connector and Add Step Button */}
                  {!isLast ? (
                    <>
                      <View style={styles.connectorLine}>
                        <View style={styles.dashDot} />
                        <View style={styles.dashDot} />
                        <View style={styles.dashDot} />
                        <View style={styles.dashDot} />
                      </View>
                      
                      {/* Add Step Button - Vertically Centered */}
                      {canEdit && (
                        <TouchableOpacity
                          style={styles.addStepButton}
                          onPress={() => {
                            if (!user) {
                              Alert.alert(
                                'Sign In Required',
                                'You need to sign in to add steps to a trip.',
                                [
                                  { text: 'Cancel', style: 'cancel' },
                                  { text: 'Sign In', onPress: () => navigation.navigate('Auth') },
                                ]
                              );
                            } else {
                              navigation.navigate('AddPlace', { tripId, afterPlaceId: place.placeId });
                            }
                          }}
                        >
                          <View style={styles.addStepIconContainer}>
                            <Icon name="add" size={20} color="#fff" />
                          </View>
                        </TouchableOpacity>
                      )}
                      
                      <View style={styles.connectorLine}>
                        <View style={styles.dashDot} />
                        <View style={styles.dashDot} />
                        <View style={styles.dashDot} />
                        <View style={styles.dashDot} />
                      </View>
                    </>
                  ) : (
                    // Last step - show + button after it
                    canEdit && (
                      <>
                        <View style={styles.connectorLine}>
                          <View style={styles.dashDot} />
                          <View style={styles.dashDot} />
                          <View style={styles.dashDot} />
                          <View style={styles.dashDot} />
                        </View>
                        <TouchableOpacity
                          style={styles.addStepButton}
                          onPress={() => {
                            if (!user) {
                              Alert.alert(
                                'Sign In Required',
                                'You need to sign in to add steps to a trip.',
                                [
                                  { text: 'Cancel', style: 'cancel' },
                                  { text: 'Sign In', onPress: () => navigation.navigate('Auth') },
                                ]
                              );
                            } else {
                              navigation.navigate('AddPlace', { tripId, afterPlaceId: place.placeId });
                            }
                          }}
                        >
                          <View style={styles.addStepIconContainer}>
                            <Icon name="add" size={20} color="#fff" />
                          </View>
                        </TouchableOpacity>
                      </>
                    )
                  )}
                </View>
              );
            }}
            ListFooterComponent={
              canEdit && places.length === 0 ? null : undefined
            }
          />
        ) : (
          <View style={styles.emptyState}>
            {canEdit ? (
              <TouchableOpacity
                style={styles.addStepButton}
                onPress={() => {
                  if (!user) {
                    Alert.alert(
                      'Sign In Required',
                      'You need to sign in to add steps to a trip.',
                      [
                        { text: 'Cancel', style: 'cancel' },
                        { text: 'Sign In', onPress: () => navigation.navigate('Auth') },
                      ]
                    );
                  } else {
                    navigation.navigate('AddPlace', { tripId });
                  }
                }}
              >
                <View style={styles.addStepIconContainer}>
                  <Icon name="add" size={24} color="#fff" />
                </View>
              </TouchableOpacity>
            ) : (
              <>
                <Icon name="location-off" size={48} color="#757575" />
                <Text style={styles.emptyStateText}>No steps yet</Text>
                <Text style={styles.emptyStateSubtext}>
                  This trip has no steps yet
                </Text>
              </>
            )}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#424242',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
    backgroundColor: '#424242',
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  settingsButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  mapContainer: {
    width: '100%',
    backgroundColor: '#424242',
  },
  stepsContainer: {
    flex: 1,
    backgroundColor: '#424242',
  },
  stepsContent: {
    padding: 16,
    paddingBottom: 32,
  },
  tripInfo: {
    marginBottom: 16,
  },
  tripTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 8,
  },
  tripMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
  },
  tripDate: {
    fontSize: 11,
    color: '#9e9e9e',
  },
  tripDescription: {
    fontSize: 12,
    color: '#bdbdbd',
    lineHeight: 16,
  },
  headerAddButtonContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 140,
    marginRight: 0,
  },
  stepWithAddButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 0,
  },
  addStepButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#000000',
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: 4,
  },
  addStepIconContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  connectorLine: {
    width: 20,
    height: 2,
    marginHorizontal: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dashDot: {
    width: 3,
    height: 2,
    backgroundColor: '#9e9e9e',
    borderRadius: 1,
  },
  stepsList: {
    paddingHorizontal: 16,
    gap: 0,
  },
  stepCardWrapper: {
    position: 'relative',
  },
  stepCard: {
    marginRight: 0,
  },
  deleteStepButton: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(244, 67, 54, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  stepContent: {
    width: 160,
    height: 140,
    borderRadius: 8,
    backgroundColor: '#616161',
    overflow: 'hidden',
  },
  pokerCardsContainer: {
    width: '100%',
    height: 70, // 50% of 140px tile height
    position: 'relative',
    marginBottom: 4,
  },
  pokerCard: {
    position: 'absolute',
    width: '100%',
    height: 70, // 50% of 140px tile height
    borderRadius: 6,
    resizeMode: 'cover',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    left: 0,
    top: 0,
  },
  pokerCardOverlay: {
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  pokerCardCount: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
  },
  stepImagePlaceholder: {
    backgroundColor: '#757575',
    justifyContent: 'center',
    alignItems: 'center',
    height: 60, // 50% of 120px tile height
    borderRadius: 6,
    marginBottom: 4,
  },
  stepName: {
    fontSize: 10,
    fontWeight: '600',
    color: '#fff',
    paddingHorizontal: 6,
    paddingTop: 4,
    paddingBottom: 2,
    minHeight: 14,
  },
  stepFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    paddingBottom: 4,
    minHeight: 14,
  },
  stepDate: {
    fontSize: 8,
    fontWeight: '400',
    color: '#9e9e9e',
    flex: 1,
  },
  stepMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  stepMetaText: {
    fontSize: 8,
    fontWeight: '500',
    color: '#9e9e9e',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
  },
  emptyStateText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#9e9e9e',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyStateSubtext: {
    fontSize: 12,
    color: '#757575',
    textAlign: 'center',
    paddingHorizontal: 32,
  },
  errorText: {
    fontSize: 16,
    color: '#fff',
    textAlign: 'center',
    marginTop: 40,
  },
});
