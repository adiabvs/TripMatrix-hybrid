import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import type { RouteProp as NavigationRouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@navigation/AppNavigator';
import type { Trip, TripExpense } from '@types';
import { useAuth } from '@contexts/AuthContext';
import ApiService from '@services/api/ApiService';
import ExpenseForm from '@components/ExpenseForm';
import LoadingSpinner from '@components/LoadingSpinner';
import { useState, useEffect } from 'react';

type AddExpenseRouteProp = NavigationRouteProp<RootStackParamList, 'AddExpense'>;
type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function AddExpenseScreen() {
  const route = useRoute<AddExpenseRouteProp>();
  const navigation = useNavigation<NavigationProp>();
  const { tripId, placeId } = route.params;
  const { user } = useAuth();

  const [trip, setTrip] = useState<Trip | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadTripData();
  }, [tripId]);

  const loadTripData = async () => {
    try {
      const tripData = await ApiService.getTrip(tripId);
      setTrip(tripData);
    } catch (error) {
      console.error('Failed to load trip data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddExpense = async (expenseData: Partial<TripExpense>) => {
    try {
      await ApiService.createExpense(expenseData);
      navigation.goBack();
    } catch (error: any) {
      console.error('Failed to add expense:', error);
      throw error;
    }
  };

  if (loading) {
    return <LoadingSpinner />;
  }

  if (!trip) {
    return null;
  }

  return (
    <View style={styles.container}>
      <ExpenseForm
        tripId={tripId}
        participants={trip.participants || []}
        onSubmit={handleAddExpense}
        onCancel={() => navigation.goBack()}
        placeId={placeId}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
});



