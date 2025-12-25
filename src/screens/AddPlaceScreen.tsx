import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  Image,
  ActivityIndicator,
  Platform,
  Linking,
  Dimensions,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import type { RouteProp as NavigationRouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@navigation/AppNavigator';
import type { TripPlace, ModeOfTravel } from '@types';
import { useAuth } from '@contexts/AuthContext';
import ApiService from '@services/api/ApiService';
import PlaceMapSelector from '@components/PlaceMapSelector';
import { launchImageLibrary, ImagePickerResponse } from 'react-native-image-picker';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { format } from 'date-fns';
import Geolocation from '@react-native-community/geolocation';
import { PermissionsAndroid } from 'react-native';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

type AddPlaceRouteProp = NavigationRouteProp<RootStackParamList, 'AddPlace'>;
type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function AddPlaceScreen() {
  const route = useRoute<AddPlaceRouteProp>();
  const navigation = useNavigation<NavigationProp>();
  const { tripId, afterPlaceId } = route.params;
  const { user } = useAuth();

  const [placeName, setPlaceName] = useState('');
  const [coordinates, setCoordinates] = useState<{ lat: number; lng: number } | null>(null);
  const [selectedLocationName, setSelectedLocationName] = useState<string | null>(null);
  const [manualLat, setManualLat] = useState('');
  const [manualLng, setManualLng] = useState('');
  const [showMap, setShowMap] = useState(false);
  const [showManualCoords, setShowManualCoords] = useState(false);
  const [useCurrentGPS, setUseCurrentGPS] = useState(false);
  const [visitedDateTime, setVisitedDateTime] = useState(new Date());
  const [modeOfTravel, setModeOfTravel] = useState<ModeOfTravel | null>(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [images, setImages] = useState<Array<{ url: string; isPublic: boolean }>>([]);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [loading, setLoading] = useState(false);
  const [geocoding, setGeocoding] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [hasGPS, setHasGPS] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [currentStep, setCurrentStep] = useState<'map' | 'form'>('form');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [showSearchInput, setShowSearchInput] = useState(false);

  const modes: ModeOfTravel[] = ['walk', 'bike', 'car', 'train', 'bus', 'flight'];
  const modeLabels: Record<ModeOfTravel, string> = {
    walk: 'Walk',
    bike: 'Bike',
    car: 'Car',
    train: 'Train',
    bus: 'Bus',
    flight: 'Flight',
  };

  // Check internet and GPS status on mount
  useEffect(() => {
    checkStatus();
  }, []);

  const checkStatus = async () => {
    setCheckingStatus(true);
    try {
      // Check internet
      const online = await ApiService.isOnline();
      setIsOnline(online);

      // Force request GPS permission
      let gpsEnabled = false;
      if (Platform.OS === 'android') {
        // Always request permission, don't just check
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          {
            title: 'Location Permission Required',
            message: 'TripMatrix needs access to your location to show your current position and allow you to select locations on the map.',
            buttonNeutral: 'Ask Me Later',
            buttonNegative: 'Cancel',
            buttonPositive: 'OK',
          }
        );
        gpsEnabled = granted === PermissionsAndroid.RESULTS.GRANTED;
      } else {
        // iOS - assume permission is available (will be requested when needed)
        gpsEnabled = true;
      }

      setHasGPS(gpsEnabled);

      // Always go to form screen
      setCurrentStep('form');
      
      // If online, show map
      if (online) {
        setShowMap(true);
      } else {
        setShowMap(false);
      }
      
      // If GPS enabled, try to get current location (with better timeout handling)
      if (gpsEnabled) {
        setLocationLoading(true);
        try {
          Geolocation.getCurrentPosition(
            (position) => {
              setLocationLoading(false);
              const coords = {
                lat: position.coords.latitude,
                lng: position.coords.longitude,
              };
              setCoordinates(coords);
            },
            (error) => {
              // Completely silent - no logging
              // If timeout, try with less accuracy
              if (error.code === 3) { // TIMEOUT
                Geolocation.getCurrentPosition(
                  (position) => {
                    setLocationLoading(false);
                    const coords = {
                      lat: position.coords.latitude,
                      lng: position.coords.longitude,
                    };
                    setCoordinates(coords);
                  },
                  () => {
                    setLocationLoading(false);
                    // Silently fail - user can still use map
                  },
                  {
                    enableHighAccuracy: false,
                    timeout: 20000,
                    maximumAge: 60000
                  }
                );
              } else {
                setLocationLoading(false);
              }
            },
            { 
              enableHighAccuracy: true, 
              timeout: 15000, 
              maximumAge: 30000 
            }
          );
        } catch (error) {
          setLocationLoading(false);
          // Silently fail
        }
      }
    } catch (error) {
      console.error('Error checking status:', error);
    } finally {
      setCheckingStatus(false);
    }
  };

  const handleLocationSelect = async (coords: { lat: number; lng: number }, name?: string) => {
    setCoordinates(coords);
    
    // Always try to reverse geocode to get closest place name if online
    if (isOnline) {
      try {
        const response = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${coords.lat}&lon=${coords.lng}&addressdetails=1`
        );
        if (response.ok) {
          const data = await response.json();
          if (data && data.display_name) {
            name = data.display_name;
          }
        }
      } catch (error) {
        // Silently fail - will use provided name or coordinates
      }
    }
    
    if (name) {
      // Store the full location name for editing
      setSelectedLocationName(name);
      // Extract main place name (e.g., "Jayanagar" from "Jayanagar, Bangalore, Karnataka, India")
      const parts = name.split(',');
      const mainName = parts[0].trim();
      setPlaceName(mainName);
    } else if (!isOnline) {
      // If no internet and no name, use coordinates as placeholder
      setPlaceName(`Location (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`);
    }
  };

  const handleGetCurrentLocation = async () => {
    if (!hasGPS) {
      // Request permission
      if (Platform.OS === 'android') {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
        );
        if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
          // Silently fail - user can still use map
          return;
        }
        setHasGPS(true);
      }
    }

    setLocationLoading(true);
    try {
      Geolocation.getCurrentPosition(
        (position) => {
          setLocationLoading(false);
          const coords = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          };
          setCoordinates(coords);
          // Map will update automatically via initialCoords prop
        },
        (error) => {
          setLocationLoading(false);
          // Completely silent - no alerts or logs
          // If timeout, try with less accuracy
          if (error.code === 3) { // TIMEOUT
            Geolocation.getCurrentPosition(
              (position) => {
                setLocationLoading(false);
                const coords = {
                  lat: position.coords.latitude,
                  lng: position.coords.longitude,
                };
                setCoordinates(coords);
              },
              () => {
                setLocationLoading(false);
                // Silently fail
              },
              {
                enableHighAccuracy: false,
                timeout: 20000,
                maximumAge: 60000
              }
            );
          }
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 }
      );
    } catch (error) {
      setLocationLoading(false);
      // Silently fail - user can still use map
    }
  };

  // Search for location (no autocomplete - button click only)
  const handleSearch = async () => {
    if (!searchQuery.trim()) {
      Alert.alert('Search Error', 'Please enter a location to search.');
      return;
    }
    
    if (!isOnline) {
      Alert.alert('No Internet', 'Search requires an internet connection.');
      return;
    }

    setIsSearching(true);
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}&limit=1&addressdetails=1`
      );
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();

      if (data && Array.isArray(data) && data.length > 0) {
        const result = data[0];
        const coords = {
          lat: parseFloat(result.lat || result.latitude || '0'),
          lng: parseFloat(result.lon || result.longitude || '0'),
        };
        
        if (!isNaN(coords.lat) && !isNaN(coords.lng)) {
          setCoordinates(coords);
          const fullName = result.display_name || result.name || searchQuery;
          setSelectedLocationName(fullName);
          // Extract main place name
          const parts = fullName.split(',');
          const mainName = parts[0].trim();
          setPlaceName(mainName);
          
          // Close search box after successful search
          setShowSearchInput(false);
          
          // Trigger location select to update map (will also reverse geocode to get closest name)
          await handleLocationSelect(coords, fullName);
        } else {
          Alert.alert('Search Error', 'Invalid location coordinates received.');
        }
      } else {
        Alert.alert('No Results', 'No location found for your search. Please try a different search term.');
      }
    } catch (error) {
      console.error('Search error:', error);
      Alert.alert('Search Error', 'Failed to search for locations. Please check your internet connection.');
    } finally {
      setIsSearching(false);
    }
  };


  const handleUseCurrentGPS = async () => {
    if (!hasGPS) {
      // Request permission
      if (Platform.OS === 'android') {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
        );
        if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
          Alert.alert('Permission Denied', 'Location permission is required to use GPS coordinates.');
          return;
        }
        setHasGPS(true);
      }
    }

    try {
      Geolocation.getCurrentPosition(
        (position) => {
          const coords = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          };
          setCoordinates(coords);
          setManualLat(coords.lat.toString());
          setManualLng(coords.lng.toString());
        },
        (error) => {
          // Silently handle - don't show alert or log
          // User can still use map to select location
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
      );
    } catch (error) {
      // Silently fail - user can still use map
    }
  };

  // Geocode place name to get coordinates (when online)
  const handleGeocodePlace = async () => {
    if (!placeName.trim()) return;

    const isOnline = await ApiService.isOnline();
    if (!isOnline) {
      Alert.alert(
        'Offline Mode',
        'Geocoding is not available offline. You can manually enter coordinates or use the map when online.',
        [
          { text: 'Enter Coordinates', onPress: () => setShowManualCoords(true) },
          { text: 'Skip', style: 'cancel' },
        ]
      );
      return;
    }

    setGeocoding(true);
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(placeName)}&limit=1`
      );
      const data = await response.json();

      if (data && data.length > 0) {
        const result = data[0];
        const coords = {
          lat: parseFloat(result.lat),
          lng: parseFloat(result.lon),
        };
        setCoordinates(coords);
        Alert.alert('Location Found', `Coordinates: ${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`);
      } else {
        Alert.alert('Not Found', 'Could not find coordinates for this place name. You can enter them manually.');
        setShowManualCoords(true);
      }
    } catch (error) {
      console.error('Geocoding error:', error);
      Alert.alert('Error', 'Failed to get coordinates. You can enter them manually.');
      setShowManualCoords(true);
    } finally {
      setGeocoding(false);
    }
  };

  const handleManualCoordsChange = () => {
    const lat = parseFloat(manualLat);
    const lng = parseFloat(manualLng);
    
    if (!isNaN(lat) && !isNaN(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      setCoordinates({ lat, lng });
    } else if (manualLat.trim() === '' && manualLng.trim() === '') {
      setCoordinates(null);
    }
  };

  useEffect(() => {
    handleManualCoordsChange();
  }, [manualLat, manualLng]);

  // Cleanup timeout on unmount

  const handleImagePicker = () => {
    launchImageLibrary(
      {
        mediaType: 'photo',
        quality: 0.8,
        selectionLimit: 10 - images.length,
      },
      async (response: ImagePickerResponse) => {
        if (response.didCancel || !response.assets) return;

        if (images.length + response.assets.length > 10) {
          Alert.alert('Error', 'Maximum 10 photos allowed');
          return;
        }

        setUploadingImages(true);
        try {
          const isOnline = await ApiService.isOnline();
          const uploadPromises = response.assets.map(async (asset) => {
            if (asset.uri) {
              try {
                const result = await ApiService.uploadImage(asset.uri, false);
                return result;
              } catch (error: any) {
                // If offline or upload fails, still use local image
                console.warn('Image upload failed, using local:', error);
                return {
                  url: asset.uri, // Use local URI
                  isPublic: false,
                };
              }
            }
            return null;
          });

          const uploadedImages = await Promise.all(uploadPromises);
          const validImages = uploadedImages.filter((img) => img !== null) as Array<{
            url: string;
            isPublic: boolean;
          }>;
          setImages([...images, ...validImages]);
          
          if (!isOnline) {
            // Show info that images will sync later
            console.log('Images stored locally, will sync when online');
          }
        } catch (error) {
          console.error('Failed to process images:', error);
          // Don't show error - images are still added locally
        } finally {
          setUploadingImages(false);
        }
      }
    );
  };

  const removeImage = (index: number) => {
    const newImages = [...images];
    newImages.splice(index, 1);
    setImages(newImages);
  };

  const handleSubmit = async () => {
    if (!placeName.trim()) {
      Alert.alert('Error', 'Please provide a place name');
      return;
    }

    // Use GPS coordinates if checkbox is checked
    let finalCoords = coordinates;
    if (useCurrentGPS && !finalCoords) {
      // Try to get GPS coordinates
      await handleUseCurrentGPS();
      finalCoords = coordinates;
    }

    // For offline, coordinates are optional
    const isOnline = await ApiService.isOnline();
    if (!isOnline && !finalCoords) {
      // Ask user if they want to add coordinates
      Alert.alert(
        'No Coordinates',
        'You are offline and no coordinates are set. Do you want to add coordinates manually?',
        [
          { 
            text: 'Add Coordinates', 
            onPress: () => setShowManualCoords(true) 
          },
          { 
            text: 'Continue Without', 
            style: 'cancel',
            onPress: async () => {
              // Submit without coordinates
              await submitPlace(null);
            }
          },
        ]
      );
      return;
    }

    await submitPlace(finalCoords);
  };

  const submitPlace = async (coords: { lat: number; lng: number } | null) => {
    setLoading(true);
    try {
      const isOnline = await ApiService.isOnline();
      const newPlace = await ApiService.addPlace({
        tripId,
        name: placeName.trim(),
        coordinates: coords || { lat: 0, lng: 0 }, // Use 0,0 if no coordinates (will be updated later)
        visitedAt: visitedDateTime,
        rating: rating > 0 ? rating : undefined,
        comment: comment || undefined,
        modeOfTravel: modeOfTravel || undefined,
        imageMetadata: images.length > 0 ? images : undefined,
        ...(afterPlaceId && { afterPlaceId }),
      });

      // Navigate to step detail screen to add more details
      if (!isOnline) {
        Alert.alert(
          'Step Added (Offline)',
          coords 
            ? 'Your step has been saved locally and will sync when you go online.'
            : 'Your step has been saved locally without coordinates. You can add coordinates later when online.',
          [
            { 
              text: 'OK', 
              onPress: () => {
                if (newPlace?.placeId) {
                  navigation.replace('PlaceDetail', { tripId, placeId: newPlace.placeId });
                } else {
                  navigation.goBack();
                }
              }
            }
          ]
        );
      } else {
        if (newPlace?.placeId) {
          navigation.replace('PlaceDetail', { tripId, placeId: newPlace.placeId });
        } else {
          navigation.goBack();
        }
      }
    } catch (error: any) {
      console.error('Failed to add place:', error);
      if (error.message?.includes('queued for sync')) {
        Alert.alert(
          'Step Added (Offline)',
          'Your step has been saved locally and will sync when you go online.',
          [{ text: 'OK', onPress: () => navigation.goBack() }]
        );
      } else {
        Alert.alert('Error', `Failed to add step: ${error.message || 'Unknown error'}`);
      }
    } finally {
      setLoading(false);
    }
  };

  if (checkingStatus) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Icon name="arrow-back" size={20} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Add Step</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#1976d2" />
        </View>
      </View>
    );
  }

  // Single screen: Map at top 40%, controls at bottom 60%
  const MAP_HEIGHT = SCREEN_HEIGHT * 0.4; // 40% for map
  const FORM_HEIGHT = SCREEN_HEIGHT * 0.6; // 60% for form

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Icon name="arrow-back" size={20} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Add Step</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Map Section - Top 40% (only if internet) */}
      {isOnline && showMap && (
        <View style={[styles.mapContainer, { height: MAP_HEIGHT }]}>
          <PlaceMapSelector
            onLocationSelect={handleLocationSelect}
            height={MAP_HEIGHT}
            initialCoords={coordinates || undefined}
            placeName={placeName || undefined}
          />
          
          {/* Search Box - Top of map */}
          {showSearchInput && (
            <View style={styles.searchBoxContainer}>
              <View style={styles.searchBoxWrapper}>
                <TextInput
                  style={styles.searchBoxInput}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder="Search for a location..."
                  placeholderTextColor="#9e9e9e"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoFocus={true}
                  onSubmitEditing={handleSearch}
                />
                <TouchableOpacity
                  onPress={handleSearch}
                  style={styles.searchBoxButton}
                  disabled={isSearching || !searchQuery.trim()}
                >
                  {isSearching ? (
                    <ActivityIndicator size="small" color="#1976d2" />
                  ) : (
                    <Icon name="search" size={20} color="#1976d2" />
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    setShowSearchInput(false);
                    setSearchQuery('');
                  }}
                  style={styles.searchBoxClose}
                >
                  <Icon name="close" size={20} color="#9e9e9e" />
                </TouchableOpacity>
              </View>
            </View>
          )}
          
          {/* Search Icon Button - Top right of map */}
          {!showSearchInput && (
            <TouchableOpacity
              style={styles.searchMapButton}
              onPress={() => setShowSearchInput(true)}
              activeOpacity={0.7}
            >
              <Icon name="search" size={24} color="#000" />
            </TouchableOpacity>
          )}
          
          {/* Compass Icon Button - Bottom right of map */}
          <TouchableOpacity
            style={styles.compassButton}
            onPress={handleGetCurrentLocation}
            activeOpacity={0.7}
            disabled={locationLoading}
          >
            {locationLoading ? (
              <ActivityIndicator size="small" color="#000" />
            ) : (
              <Icon name="my-location" size={24} color="#000" />
            )}
          </TouchableOpacity>
          
          {/* Loading Overlay - Show when getting location */}
          {locationLoading && (
            <View style={styles.locationLoadingOverlay}>
              <View style={styles.locationLoadingContainer}>
                <ActivityIndicator size="large" color="#1976d2" />
                <Text style={styles.locationLoadingText}>Getting location...</Text>
              </View>
            </View>
          )}
        </View>
      )}

      {/* Form Section - Bottom 60% */}
      <ScrollView 
        style={[styles.scrollView, { maxHeight: FORM_HEIGHT }]} 
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.section}>
          <Text style={styles.label}>Date & Time *</Text>
          <Text style={styles.dateText}>{format(visitedDateTime, 'MMM dd, yyyy HH:mm')}</Text>
          <Text style={styles.hint}>Using current date/time</Text>
        </View>


        <View style={styles.section}>
          <Text style={styles.label}>Place Name *</Text>
          <TextInput
            style={styles.input}
            value={placeName}
            onChangeText={setPlaceName}
            placeholder="Enter place name (e.g., Paris, France)"
            placeholderTextColor="#9e9e9e"
            editable={true}
          />
          {selectedLocationName && (
            <View style={styles.selectedLocationContainer}>
              <Icon name="location-on" size={16} color="#4caf50" />
              <Text style={styles.selectedLocationText} numberOfLines={2}>
                {selectedLocationName}
              </Text>
            </View>
          )}
          {coordinates && !isOnline && (
            <Text style={styles.hint}>
              Coordinates: {coordinates.lat.toFixed(6)}, {coordinates.lng.toFixed(6)}
            </Text>
          )}

          {/* GPS Button - Only if no internet */}
          {!isOnline && (
            <View style={styles.gpsButtonContainer}>
              {hasGPS ? (
                <TouchableOpacity
                  style={styles.gpsButton}
                  onPress={handleUseCurrentGPS}
                >
                  <Icon name="my-location" size={20} color="#fff" />
                  <Text style={styles.gpsButtonText}>
                    Use Current GPS Location
                  </Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={styles.gpsButton}
                  onPress={async () => {
                    if (Platform.OS === 'android') {
                      const granted = await PermissionsAndroid.request(
                        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
                        {
                          title: 'Location Permission',
                          message: 'TripMatrix needs location access to get your GPS coordinates.',
                          buttonNeutral: 'Ask Me Later',
                          buttonNegative: 'Cancel',
                          buttonPositive: 'OK',
                        }
                      );
                      if (granted === PermissionsAndroid.RESULTS.GRANTED) {
                        setHasGPS(true);
                        handleUseCurrentGPS();
                      }
                    }
                  }}
                >
                  <Icon name="my-location" size={20} color="#fff" />
                  <Text style={styles.gpsButtonText}>
                    Request GPS Permission
                  </Text>
                </TouchableOpacity>
              )}
              {coordinates && (
                <Text style={[styles.hint, { color: '#4caf50', marginTop: 4 }]}>
                  ✓ GPS: {coordinates.lat.toFixed(6)}, {coordinates.lng.toFixed(6)}
                </Text>
              )}
            </View>
          )}
        </View>

      <View style={styles.section}>
        <Text style={styles.label}>Mode of Travel (optional)</Text>
        <View style={styles.modeContainer}>
          {modes.map((mode) => (
            <TouchableOpacity
              key={mode}
              style={[
                styles.modeButton,
                modeOfTravel === mode && styles.modeButtonSelected,
              ]}
              onPress={() => setModeOfTravel(modeOfTravel === mode ? null : mode)}
            >
              <Text
                style={[
                  styles.modeText,
                  modeOfTravel === mode && styles.modeTextSelected,
                ]}
              >
                {modeLabels[mode]}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Photos</Text>
        <TouchableOpacity
          style={styles.imagePickerButton}
          onPress={handleImagePicker}
          disabled={uploadingImages || images.length >= 10}
        >
          <Icon name="add-photo-alternate" size={24} color="#757575" />
          <Text style={styles.imagePickerText}>
            {uploadingImages
              ? 'Uploading...'
              : images.length >= 10
              ? `Maximum 10 photos (${images.length}/10)`
              : `Add Photos (${images.length}/10)`}
          </Text>
        </TouchableOpacity>
        {images.length > 0 && (
          <View style={styles.imagesContainer}>
            {images.map((image, index) => (
              <View key={index} style={styles.imageWrapper}>
                <Image source={{ uri: image.url }} style={styles.image} />
                <TouchableOpacity
                  style={styles.removeImageButton}
                  onPress={() => removeImage(index)}
                >
                  <Icon name="close" size={16} color="#fff" />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Rating (1-5)</Text>
        <View style={styles.ratingContainer}>
          {[1, 2, 3, 4, 5].map((star) => (
            <TouchableOpacity
              key={star}
              onPress={() => setRating(star)}
              style={styles.starButton}
            >
              <Icon
                name={star <= rating ? 'star' : 'star-border'}
                size={32}
                color={star <= rating ? '#ffc107' : '#e0e0e0'}
              />
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Comment</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          value={comment}
          onChangeText={setComment}
          placeholder="Write about your experience..."
          multiline
          numberOfLines={4}
        />
      </View>

      <View style={styles.actions}>
        <TouchableOpacity
          style={[styles.button, styles.submitButton, (!placeName.trim() || loading) && styles.submitButtonDisabled]}
          onPress={handleSubmit}
          disabled={loading || !placeName.trim()}
        >
          <Text style={styles.submitButtonText}>
            {loading ? 'Adding...' : 'Add Step'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.button, styles.cancelButton]}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.cancelButtonText}>Cancel</Text>
        </TouchableOpacity>
      </View>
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
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  fullScreenMapContainer: {
    flex: 1,
    backgroundColor: '#424242',
  },
  mapWrapper: {
    flex: 1,
    backgroundColor: '#424242',
  },
  mapContainer: {
    position: 'relative',
    width: '100%',
    backgroundColor: '#424242',
    overflow: 'hidden',
  },
  searchBoxContainer: {
    position: 'absolute',
    top: 16,
    left: 16,
    right: 16,
    zIndex: 1000,
  },
  searchBoxWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  searchBoxInput: {
    flex: 1,
    fontSize: 14,
    color: '#000',
    paddingVertical: 4,
  },
  searchBoxButton: {
    marginLeft: 8,
    padding: 4,
  },
  searchBoxClose: {
    marginLeft: 8,
    padding: 4,
  },
  searchMapButton: {
    position: 'absolute',
    top: 16,
    right: 16,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    zIndex: 1000,
  },
  compassButton: {
    position: 'absolute',
    bottom: 16,
    right: 16,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    zIndex: 1000,
  },
  locationLoadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1001,
  },
  locationLoadingContainer: {
    backgroundColor: '#424242',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    minWidth: 150,
  },
  locationLoadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#fff',
    fontWeight: '500',
  },
  selectedLocationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#616161',
    borderRadius: 8,
    padding: 12,
    marginTop: 8,
    gap: 8,
  },
  selectedLocationText: {
    flex: 1,
    fontSize: 14,
    color: '#fff',
    fontWeight: '500',
  },
  headerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    paddingTop: Platform.OS === 'android' ? 8 : 40,
    paddingBottom: 12,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  backButtonOverlay: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    borderRadius: 20,
  },
  headerTitleOverlay: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    flex: 1,
    textAlign: 'center',
  },
  nextButtonOverlay: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: 'rgba(25, 118, 210, 0.9)',
    borderRadius: 20,
  },
  nextButtonTextOverlay: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  searchContainer: {
    backgroundColor: '#424242',
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderTopWidth: 1,
    borderTopColor: '#616161',
  },
  searchInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#424242',
    borderBottomWidth: 1,
    borderBottomColor: '#616161',
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 8,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#fff',
    paddingVertical: 10,
  },
  searchLoading: {
    marginLeft: 8,
  },
  autocompleteContainer: {
    maxHeight: 200,
    backgroundColor: '#616161',
    borderRadius: 8,
    marginTop: 8,
    overflow: 'hidden',
    zIndex: 1000,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  autocompleteList: {
    maxHeight: 200,
  },
  autocompleteItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#424242',
  },
  autocompleteText: {
    flex: 1,
    fontSize: 14,
    color: '#fff',
    marginLeft: 8,
  },
  nextButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  nextButtonText: {
    color: '#1976d2',
    fontSize: 14,
    fontWeight: '600',
  },
  gpsButtonContainer: {
    marginTop: 12,
  },
  gpsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1976d2',
    borderRadius: 8,
    padding: 12,
    gap: 8,
  },
  gpsButtonText: {
    fontSize: 14,
    color: '#fff',
    fontWeight: '600',
  },
  section: {
    marginBottom: 24,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: '#bdbdbd',
    marginBottom: 8,
  },
  dateText: {
    fontSize: 14,
    color: '#fff',
    marginBottom: 4,
  },
  hint: {
    fontSize: 12,
    color: '#9e9e9e',
  },
  input: {
    backgroundColor: 'transparent',
    paddingHorizontal: 0,
    paddingVertical: 10,
    fontSize: 14,
    color: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#9e9e9e',
    borderRadius: 0,
    marginTop: 8,
  },
  textArea: {
    minHeight: 100,
    textAlignVertical: 'top',
    borderBottomWidth: 1,
    borderBottomColor: '#9e9e9e',
    borderRadius: 0,
  },
  modeContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  modeButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#616161',
    backgroundColor: '#616161',
  },
  modeButtonSelected: {
    borderColor: '#1976d2',
    backgroundColor: '#1976d2',
  },
  modeText: {
    fontSize: 12,
    color: '#fff',
  },
  modeTextSelected: {
    color: '#fff',
    fontWeight: '600',
  },
  imagePickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#616161',
    borderRadius: 8,
    marginTop: 8,
    gap: 8,
  },
  imagePickerText: {
    fontSize: 14,
    color: '#9e9e9e',
  },
  imagesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  imageWrapper: {
    position: 'relative',
    width: 100,
    height: 100,
  },
  image: {
    width: 100,
    height: 100,
    borderRadius: 8,
  },
  removeImageButton: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    borderRadius: 12,
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  ratingContainer: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  starButton: {
    padding: 4,
  },
  actions: {
    padding: 16,
    gap: 12,
  },
  button: {
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  submitButton: {
    backgroundColor: '#1976d2',
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: '#616161',
    borderWidth: 1,
    borderColor: '#616161',
  },
  cancelButtonText: {
    color: '#fff',
    fontSize: 14,
  },
  nameInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  nameInput: {
    flex: 1,
    marginTop: 0,
  },
  geocodeButton: {
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#1976d2',
    backgroundColor: '#616161',
  },
  geocodeButtonDisabled: {
    opacity: 0.5,
  },
  toggleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    paddingVertical: 8,
    gap: 4,
  },
  toggleButtonText: {
    fontSize: 14,
    color: '#1976d2',
    fontWeight: '500',
  },
  textArea: {
    minHeight: 100,
    textAlignVertical: 'top',
  },
  mapContainerForm: {
    marginTop: 12,
  },
  coordsContainer: {
    marginTop: 12,
    padding: 12,
    backgroundColor: '#616161',
    borderRadius: 8,
  },
  coordsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  coordInputWrapper: {
    flex: 1,
  },
  coordLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#757575',
    marginBottom: 4,
  },
  coordInput: {
    backgroundColor: '#424242',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#fff',
    borderWidth: 1,
    borderColor: '#616161',
  },
  submitButtonDisabled: {
    opacity: 0.5,
  },
});


