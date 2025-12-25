import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useAuth } from '@contexts/AuthContext';

// Screens
import HomeScreen from '@screens/HomeScreen';
import TripsScreen from '@screens/TripsScreen';
import TripDetailScreen from '@screens/TripDetailScreen';
import NewTripScreen from '@screens/NewTripScreen';
import AddPlaceScreen from '@screens/AddPlaceScreen';
import AddExpenseScreen from '@screens/AddExpenseScreen';
import TripSettingsScreen from '@screens/TripSettingsScreen';
import AuthScreen from '@screens/AuthScreen';
import ProfileScreen from '@screens/ProfileScreen';

// Icons (using vector icons)
import Icon from 'react-native-vector-icons/MaterialIcons';

export type RootStackParamList = {
  Main: undefined;
  TripDetail: { tripId: string };
  NewTrip: undefined;
  AddPlace: { tripId: string };
  AddExpense: { tripId: string; placeId?: string };
  TripSettings: { tripId: string };
  Auth: undefined;
};

export type MainTabParamList = {
  Home: undefined;
  Trips: undefined;
  Profile: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();

function MainTabs() {
  const { user } = useAuth();
  
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: '#424242', // Dark grey
          borderTopWidth: 0,
          elevation: 8,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 0.3,
          shadowRadius: 4,
        },
        tabBarActiveTintColor: '#ffffff', // White for active
        tabBarInactiveTintColor: '#b0b0b0', // Light grey for inactive
      }}
    >
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <Icon name="home" size={size} color={color} />
          ),
          tabBarLabel: 'Discover',
        }}
      />
      <Tab.Screen
        name="Trips"
        component={TripsScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <Icon name="map" size={size} color={color} />
          ),
          tabBarLabel: 'My Trips',
        }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <Icon name="person" size={size} color={color} />
          ),
          tabBarLabel: user ? 'Profile' : 'Sign In',
        }}
      />
    </Tab.Navigator>
  );
}

export default function AppNavigator() {
  const { user, loading } = useAuth();

  if (loading) {
    return null; // Or a loading screen
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {/* Always allow access to Main tabs (Home is public, Trips/Profile require auth) */}
        <Stack.Screen name="Main" component={MainTabs} />
        <Stack.Screen
          name="TripDetail"
          component={TripDetailScreen}
          options={{ headerShown: true, title: 'Trip Details' }}
        />
        <Stack.Screen
          name="Auth"
          component={AuthScreen}
          options={{ headerShown: true, title: 'Sign In' }}
        />
        {/* Protected screens - require authentication */}
        {user && (
          <>
            <Stack.Screen
              name="NewTrip"
              component={NewTripScreen}
              options={{ headerShown: true, title: 'New Trip' }}
            />
            <Stack.Screen
              name="AddPlace"
              component={AddPlaceScreen}
              options={{ headerShown: true, title: 'Add Step' }}
            />
            <Stack.Screen
              name="AddExpense"
              component={AddExpenseScreen}
              options={{ headerShown: true, title: 'Add Expense' }}
            />
            <Stack.Screen
              name="TripSettings"
              component={TripSettingsScreen}
              options={{ headerShown: true, title: 'Trip Settings' }}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

