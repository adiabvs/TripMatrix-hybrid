import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import type { RouteProp as NavigationRouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@navigation/AppNavigator';
import type { Trip, TripPlace, TripExpense, TripRoute } from '@types';
import ApiService from '@services/api/ApiService';
import LoadingSpinner from '@components/LoadingSpinner';
import TripMap from '@components/TripMap';
import { useAuth } from '@contexts/AuthContext';
import { useTheme } from '@theme';
import { format } from 'date-fns';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { Image, Alert } from 'react-native';

type TripDetailRouteProp = NavigationRouteProp<RootStackParamList, 'TripDetail'>;
type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

/**
 * TripDetailScreen - Shows detailed trip information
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

  if (loading) {
    return <LoadingSpinner />;
  }

  if (!trip) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>Trip not found</Text>
      </View>
    );
  }

  // Safely parse the date, handling invalid values
  const startDate = trip.startTime ? new Date(trip.startTime) : new Date();
  const isValidStartDate = !isNaN(startDate.getTime());
  const endDate = trip.endTime ? new Date(trip.endTime) : null;
  const isValidEndDate = endDate ? !isNaN(endDate.getTime()) : false;
  const statusColor = trip.status === 'completed' ? colors.success : colors.primary;
  const isCreator = user?.uid === trip.creatorId;
  const canEdit = isCreator || trip.participants?.some((p) => p.uid === user?.uid) || false;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
      }
    >
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <View style={styles.headerTop}>
          <Text style={[styles.title, { color: colors.text }]}>{trip.title}</Text>
          {canEdit && (
            <View style={styles.headerActions}>
              <TouchableOpacity
                onPress={() => navigation.navigate('TripSettings', { tripId })}
                style={styles.settingsButton}
              >
                <Icon name="settings" size={24} color={colors.textSecondary} />
              </TouchableOpacity>
              {isCreator && (
                <TouchableOpacity
                  onPress={() => {
                    Alert.alert(
                      'Delete Trip',
                      `Are you sure you want to delete "${trip.title}"? This action cannot be undone.`,
                      [
                        { text: 'Cancel', style: 'cancel' },
                        {
                          text: 'Delete',
                          style: 'destructive',
                          onPress: async () => {
                            try {
                              await ApiService.deleteTrip(tripId);
                              navigation.goBack();
                              // Refresh trips list if we're coming from TripsScreen
                              navigation.navigate('Trips');
                            } catch (error: any) {
                              Alert.alert(
                                'Error',
                                error.message || 'Failed to delete trip. Please try again.'
                              );
                            }
                          },
                        },
                      ]
                    );
                  }}
                  style={styles.deleteButton}
                >
                  <Icon name="delete" size={24} color={colors.error} />
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>
        <View style={styles.headerBottom}>
          <View style={[styles.statusBadge, { backgroundColor: statusColor }]}>
            <Text style={styles.statusText}>
              {trip.status === 'completed' ? 'Completed' : 'Active'}
            </Text>
          </View>
          {canEdit && (
            <TouchableOpacity
              style={[styles.addStepButton, { backgroundColor: colors.primary }]}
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
              <Icon name="add" size={20} color="#fff" />
              <Text style={styles.addStepButtonText}>Add Step</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {trip.description && (
        <View style={[styles.section, { backgroundColor: colors.surface }]}>
          <Text style={[styles.description, { color: colors.textSecondary }]}>{trip.description}</Text>
        </View>
      )}

      <View style={[styles.section, { backgroundColor: colors.surface }]}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Trip Details</Text>
        <View style={styles.detailRow}>
          <Icon name="calendar-today" size={20} color={colors.textSecondary} />
          <Text style={[styles.detailText, { color: colors.textSecondary }]}>
            Started: {isValidStartDate ? format(startDate, 'MMM dd, yyyy') : 'Date TBD'}
          </Text>
        </View>
        {trip.totalDistance && (
          <View style={styles.detailRow}>
            <Icon name="straighten" size={20} color={colors.textSecondary} />
            <Text style={[styles.detailText, { color: colors.textSecondary }]}>
              Distance: {(trip.totalDistance / 1000).toFixed(2)} km
            </Text>
          </View>
        )}
        {trip.totalExpense && (
          <View style={styles.detailRow}>
            <Icon name="attach-money" size={20} color={colors.textSecondary} />
            <Text style={[styles.detailText, { color: colors.textSecondary }]}>
              Total Expense: ${trip.totalExpense.toFixed(2)}
            </Text>
          </View>
        )}
      </View>

      {/* Map Section */}
      {places.length > 0 && (
        <View style={[styles.section, { backgroundColor: colors.surface }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Route Map</Text>
          <TripMap routes={routes} places={places} height={300} />
        </View>
      )}

      {/* Places Section - Polarsteps Timeline Style */}
      {places.length > 0 && (
        <View style={[styles.section, { backgroundColor: colors.background }]}>
          <View style={[styles.sectionHeader, { borderBottomColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Steps</Text>
            <Text style={[styles.stepCount, { color: colors.textSecondary }]}>{places.length} steps</Text>
          </View>
          {places.map((place, index) => {
            // Get expenses for this place
            const placeExpenses = expenses.filter(
              (exp) => exp.placeId === place.placeId
            );
            const totalExpense = placeExpenses.reduce(
              (sum, exp) => sum + exp.amount,
              0
            );

            const visitedDate = new Date(place.visitedAt);
            const isValidDate = !isNaN(visitedDate.getTime());
            const isLast = index === places.length - 1;

            return (
              <View key={place.placeId} style={styles.timelineItem}>
                {/* Timeline line */}
                {!isLast && <View style={[styles.timelineLine, { backgroundColor: colors.border }]} />}
                
                {/* Timeline dot */}
                <View style={[styles.timelineDot, { backgroundColor: colors.primary }]}>
                  <View style={[styles.timelineDotInner, { backgroundColor: colors.primary }]} />
                </View>

                {/* Step content */}
                <View style={[styles.stepContent, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  {/* Date header */}
                  {isValidDate && (
                    <Text style={[styles.stepDate, { color: colors.textSecondary }]}>
                      {format(visitedDate, 'MMM dd, yyyy • HH:mm')}
                    </Text>
                  )}
                  
                  {/* Step name */}
                  <Text style={[styles.stepName, { color: colors.text }]}>{place.name}</Text>
                  
                  {/* Images - Polarsteps style large images */}
                  {place.imageMetadata && place.imageMetadata.length > 0 && (
                    <View style={styles.stepImages}>
                      {place.imageMetadata.length === 1 ? (
                        <Image
                          source={{ uri: place.imageMetadata[0].url }}
                          style={styles.stepImageSingle}
                        />
                      ) : (
                        <View style={styles.stepImagesGrid}>
                          {place.imageMetadata.slice(0, 4).map((img, imgIndex) => (
                            <Image
                              key={imgIndex}
                              source={{ uri: img.url }}
                              style={styles.stepImageGrid}
                            />
                          ))}
                          {place.imageMetadata.length > 4 && (
                            <View style={[styles.moreImagesOverlay, styles.stepImageGrid]}>
                              <Text style={styles.moreImagesText}>
                                +{place.imageMetadata.length - 4}
                              </Text>
                            </View>
                          )}
                        </View>
                      )}
                    </View>
                  )}
                  
                  {/* Comment */}
                  {place.comment && (
                    <Text style={[styles.stepComment, { color: colors.textSecondary }]}>
                      {place.comment}
                    </Text>
                  )}
                  
                  {/* Rating and mode of travel */}
                  <View style={styles.stepMeta}>
                    {place.rating && (
                      <View style={styles.stepMetaItem}>
                        <Icon name="star" size={16} color={colors.warning} />
                        <Text style={[styles.stepMetaText, { color: colors.textSecondary }]}>
                          {place.rating}/5
                        </Text>
                      </View>
                    )}
                    {place.modeOfTravel && (
                      <View style={styles.stepMetaItem}>
                        <Icon name="directions" size={16} color={colors.textSecondary} />
                        <Text style={[styles.stepMetaText, { color: colors.textSecondary }]}>
                          {place.modeOfTravel}
                        </Text>
                      </View>
                    )}
                  </View>
                
                  {/* Expenses for this place */}
                  {placeExpenses.length > 0 && (
                    <View style={[styles.stepExpenses, { backgroundColor: colors.background }]}>
                      <Text style={[styles.stepExpensesTitle, { color: colors.text }]}>
                        Expenses ({placeExpenses.length})
                      </Text>
                      {placeExpenses.map((expense) => (
                        <View key={expense.expenseId} style={[styles.stepExpenseItem, { borderBottomColor: colors.border }]}>
                          <View style={styles.expenseHeader}>
                            <Text style={[styles.expenseAmount, { color: colors.text }]}>
                              {expense.currency} {expense.amount.toFixed(2)}
                            </Text>
                            <Text style={[styles.expensePaidBy, { color: colors.textSecondary }]}>Paid by: {expense.paidBy}</Text>
                          </View>
                          {expense.description && (
                            <Text style={[styles.expenseDescription, { color: colors.textSecondary }]}>{expense.description}</Text>
                          )}
                        </View>
                      ))}
                      {totalExpense > 0 && (
                        <Text style={[styles.stepTotalExpense, { color: colors.text }]}>
                          Total: {placeExpenses[0]?.currency || 'USD'} {totalExpense.toFixed(2)}
                        </Text>
                      )}
                    </View>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      )}

      {/* General expenses (not associated with a place) */}
      {expenses.filter((exp) => !exp.placeId).length > 0 && (
        <View style={[styles.section, { backgroundColor: colors.surface }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>General Expenses ({expenses.filter((exp) => !exp.placeId).length})</Text>
          {expenses
            .filter((exp) => !exp.placeId)
            .map((expense) => (
              <View key={expense.expenseId} style={[styles.expenseItem, { borderBottomColor: colors.border }]}>
                <View style={styles.expenseHeader}>
                  <Text style={[styles.expenseAmount, { color: colors.text }]}>
                    {expense.currency} {expense.amount.toFixed(2)}
                  </Text>
                  <Text style={[styles.expensePaidBy, { color: colors.textSecondary }]}>Paid by: {expense.paidBy}</Text>
                </View>
                {expense.description && (
                  <Text style={[styles.expenseDescription, { color: colors.textSecondary }]}>{expense.description}</Text>
                )}
              </View>
            ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    padding: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  headerBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  settingsButton: {
    padding: 4,
  },
  deleteButton: {
    padding: 4,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  addStepButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    gap: 6,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  addStepButtonText: {
    fontSize: 14,
    color: '#fff',
    fontWeight: '600',
  },
  title: {
    fontSize: 24,
    fontWeight: '600',
    color: '#212121',
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  statusText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  section: {
    padding: 16,
    marginTop: 8,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 12,
    marginBottom: 16,
    borderBottomWidth: 1,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '700',
  },
  stepCount: {
    fontSize: 14,
    fontWeight: '400',
  },
  timelineItem: {
    flexDirection: 'row',
    marginBottom: 24,
    position: 'relative',
  },
  timelineLine: {
    position: 'absolute',
    left: 11,
    top: 24,
    width: 2,
    height: '100%',
  },
  timelineDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    marginRight: 16,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1,
  },
  timelineDotInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  stepContent: {
    flex: 1,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    marginBottom: 8,
  },
  stepDate: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  stepName: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 12,
  },
  stepImages: {
    marginBottom: 12,
  },
  stepImageSingle: {
    width: '100%',
    height: 300,
    borderRadius: 12,
    resizeMode: 'cover',
  },
  stepImagesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  stepImageGrid: {
    width: '48%',
    height: 150,
    borderRadius: 8,
    resizeMode: 'cover',
  },
  stepComment: {
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 12,
  },
  stepMeta: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 8,
  },
  stepMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  stepMetaText: {
    fontSize: 13,
    fontWeight: '500',
  },
  description: {
    fontSize: 16,
    color: '#757575',
    lineHeight: 24,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  detailText: {
    fontSize: 14,
    color: '#757575',
  },
  stepExpenses: {
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
  },
  stepExpensesTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  stepExpenseItem: {
    paddingBottom: 8,
    marginBottom: 8,
    borderBottomWidth: 1,
  },
  stepTotalExpense: {
    fontSize: 15,
    fontWeight: '600',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  moreImagesOverlay: {
    width: 80,
    height: 80,
    borderRadius: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  moreImagesText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  addExpenseButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#1976d2',
    gap: 4,
    marginTop: 8,
  },
  addExpenseText: {
    fontSize: 12,
    color: '#1976d2',
    fontWeight: '600',
  },
  expenseItem: {
    marginBottom: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  expenseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  expenseAmount: {
    fontSize: 16,
    fontWeight: '600',
  },
  expensePaidBy: {
    fontSize: 12,
    color: '#757575',
  },
  expenseDescription: {
    fontSize: 14,
    color: '#757575',
  },
  errorText: {
    fontSize: 16,
    color: '#d32f2f',
    textAlign: 'center',
    marginTop: 40,
  },
  placeExpensesContainer: {
    marginTop: 12,
    padding: 12,
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  placeExpensesTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#212121',
    marginBottom: 8,
  },
  placeExpenseItem: {
    marginBottom: 8,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  placeTotalExpense: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1976d2',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
});

