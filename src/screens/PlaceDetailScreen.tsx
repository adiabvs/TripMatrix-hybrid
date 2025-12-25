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
  Dimensions,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import type { RouteProp as NavigationRouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@navigation/AppNavigator';
import type { TripPlace, ModeOfTravel, TripExpense } from '@types';
import { useAuth } from '@contexts/AuthContext';
import ApiService from '@services/api/ApiService';
import PlaceMapSelector from '@components/PlaceMapSelector';
import { launchImageLibrary, ImagePickerResponse } from 'react-native-image-picker';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { format } from 'date-fns';
import Geolocation from '@react-native-community/geolocation';
import { PermissionsAndroid } from 'react-native';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

type PlaceDetailRouteProp = NavigationRouteProp<RootStackParamList, 'PlaceDetail'>;
type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function PlaceDetailScreen() {
  const route = useRoute<PlaceDetailRouteProp>();
  const navigation = useNavigation<NavigationProp>();
  const { tripId, placeId } = route.params;
  const { user } = useAuth();

  const [place, setPlace] = useState<TripPlace | null>(null);
  const [placeName, setPlaceName] = useState('');
  const [coordinates, setCoordinates] = useState<{ lat: number; lng: number } | null>(null);
  const [selectedLocationName, setSelectedLocationName] = useState<string | null>(null);
  const [visitedDateTime, setVisitedDateTime] = useState(new Date());
  const [modeOfTravel, setModeOfTravel] = useState<ModeOfTravel | null>(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [images, setImages] = useState<Array<{ url: string; isPublic: boolean }>>([]);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [hasGPS, setHasGPS] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [currentStep, setCurrentStep] = useState<'map' | 'form'>('form');
  const [useCurrentGPS, setUseCurrentGPS] = useState(false);
  const [expenses, setExpenses] = useState<TripExpense[]>([]);
  const [loadingExpenses, setLoadingExpenses] = useState(false);

  const modes: ModeOfTravel[] = ['walk', 'bike', 'car', 'train', 'bus', 'flight'];
  const modeLabels: Record<ModeOfTravel, string> = {
    walk: 'Walk',
    bike: 'Bike',
    car: 'Car',
    train: 'Train',
    bus: 'Bus',
    flight: 'Flight',
  };

  useEffect(() => {
    checkStatus();
    loadPlace();
    loadExpenses();
  }, [placeId]);

  // Reload expenses when screen comes into focus (e.g., after adding an expense)
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      loadExpenses();
    });
    return unsubscribe;
  }, [navigation]);

  const loadExpenses = async () => {
    setLoadingExpenses(true);
    try {
      const tripExpenses = await ApiService.getTripExpenses(tripId);
      // Filter expenses for this place
      const placeExpenses = tripExpenses.filter(exp => exp.placeId === placeId);
      setExpenses(placeExpenses);
    } catch (error) {
      console.error('Failed to load expenses:', error);
      setExpenses([]);
    } finally {
      setLoadingExpenses(false);
    }
  };

  const checkStatus = async () => {
    setCheckingStatus(true);
    try {
      // Check internet
      const online = await ApiService.isOnline();
      setIsOnline(online);

      // Check GPS permission
      let gpsEnabled = false;
      if (Platform.OS === 'android') {
        const granted = await PermissionsAndroid.check(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
        );
        gpsEnabled = granted;
      } else {
        // iOS - assume permission is available (will be requested when needed)
        gpsEnabled = true;
      }

      setHasGPS(gpsEnabled);
    } catch (error) {
      console.error('Error checking status:', error);
    } finally {
      setCheckingStatus(false);
    }
  };

  const handleLocationSelect = (coords: { lat: number; lng: number }, name?: string) => {
    setCoordinates(coords);
    if (name) {
      // Store the full location name for editing
      setSelectedLocationName(name);
      // Extract main place name (e.g., "Jayanagar" from "Jayanagar, Bangalore, Karnataka, India")
      const parts = name.split(',');
      const mainName = parts[0].trim();
      setPlaceName(mainName);
    }
    // After selecting location, move to form
    setCurrentStep('form');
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
        },
        (error) => {
          // Silently fail - no error logging or alerts
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
      );
    } catch (error) {
      // Silently fail - no error logging or alerts
    }
  };

  const loadPlace = async () => {
    try {
      const places = await ApiService.getTripPlaces(tripId);
      const foundPlace = places.find((p) => p.placeId === placeId);
      if (foundPlace) {
        setPlace(foundPlace);
        setPlaceName(foundPlace.name || '');
        
        // Safely parse the date
        if (foundPlace.visitedAt) {
          const date = new Date(foundPlace.visitedAt);
          if (!isNaN(date.getTime())) {
            setVisitedDateTime(date);
          } else {
            setVisitedDateTime(new Date());
          }
        } else {
          setVisitedDateTime(new Date());
        }
        
        setModeOfTravel(foundPlace.modeOfTravel || null);
        setRating(foundPlace.rating || 0);
        setComment(foundPlace.comment || '');
        setImages(foundPlace.imageMetadata || []);
        if (foundPlace.coordinates) {
          setCoordinates(foundPlace.coordinates);
        }
      }
    } catch (error) {
      console.error('Failed to load place:', error);
      Alert.alert('Error', 'Failed to load step details');
    } finally {
      setLoading(false);
    }
  };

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
                console.warn('Image upload failed, using local:', error);
                return {
                  url: asset.uri,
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
        } catch (error) {
          console.error('Failed to process images:', error);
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

  const handleSave = async () => {
    if (!placeName.trim()) {
      Alert.alert('Error', 'Please provide a place name');
      return;
    }

    if (!placeId) {
      Alert.alert('Error', 'Place ID is missing');
      return;
    }

    setSaving(true);
    try {
      const isOnline = await ApiService.isOnline();
      
      // Use GPS coordinates if checkbox is checked
      let finalCoords = coordinates;
      if (useCurrentGPS && !finalCoords) {
        // Try to get GPS coordinates
        await handleUseCurrentGPS();
        finalCoords = coordinates;
      }

      // Update place via API
      const updatedPlace = await ApiService.updatePlace(placeId, {
        name: placeName.trim(),
        visitedAt: visitedDateTime,
        rating: rating > 0 ? rating : undefined,
        comment: comment || undefined,
        modeOfTravel: modeOfTravel || undefined,
        imageMetadata: images.length > 0 ? images : undefined,
        coordinates: finalCoords || undefined,
      });

      if (!isOnline) {
        Alert.alert(
          'Step Updated (Offline)',
          'Your changes have been saved locally and will sync when you go online.',
          [{ text: 'OK', onPress: () => navigation.goBack() }]
        );
      } else {
        // Update local state
        setPlace(updatedPlace);
        Alert.alert('Success', 'Step updated successfully', [
          { text: 'OK', onPress: () => navigation.goBack() },
        ]);
      }
    } catch (error: any) {
      console.error('Failed to save place:', error);
      if (error.message?.includes('queued for sync')) {
        Alert.alert(
          'Step Updated (Offline)',
          'Your changes have been saved locally and will sync when you go online.',
          [{ text: 'OK', onPress: () => navigation.goBack() }]
        );
      } else {
        Alert.alert('Error', `Failed to save step: ${error.message || 'Unknown error'}`);
      }
    } finally {
      setSaving(false);
    }
  };

  if (checkingStatus || loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#1976d2" />
      </View>
    );
  }

  if (!place) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>Step not found</Text>
      </View>
    );
  }

  // If internet + GPS, show full screen map first (only if coordinates exist or user wants to change)
  // For edit, we'll show map option if user wants to change location
  // For now, let's check if we should show map based on status
  const shouldShowMapStep = isOnline && hasGPS && currentStep === 'map';

  if (shouldShowMapStep) {
    return (
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => setCurrentStep('form')}
          >
            <Icon name="arrow-back" size={20} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Select Location</Text>
          <TouchableOpacity
            style={styles.nextButton}
            onPress={() => setCurrentStep('form')}
          >
            <Text style={styles.nextButtonText}>Next</Text>
          </TouchableOpacity>
        </View>

        {/* Full Screen Map */}
        <View style={styles.fullScreenMapContainer}>
          <PlaceMapSelector
            onLocationSelect={handleLocationSelect}
            height={SCREEN_HEIGHT - 60} // Full height minus header
            initialCoords={coordinates || undefined}
          />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => {
            if (currentStep === 'form' && isOnline && hasGPS) {
              setCurrentStep('map');
            } else {
              navigation.goBack();
            }
          }}
        >
          <Icon name="arrow-back" size={20} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Step Details</Text>
        {isOnline && hasGPS && (
          <TouchableOpacity
            style={styles.mapButton}
            onPress={() => setCurrentStep('map')}
          >
            <Icon name="map" size={20} color="#1976d2" />
          </TouchableOpacity>
        )}
        {!(isOnline && hasGPS) && <View style={{ width: 40 }} />}
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {/* Place Name */}
        <View style={styles.section}>
          <Text style={styles.label}>Place Name *</Text>
          <TextInput
            style={styles.input}
            value={placeName}
            onChangeText={setPlaceName}
            placeholder="Enter place name (e.g., Jayanagar, Bangalore)"
            placeholderTextColor="#9e9e9e"
          />
          {selectedLocationName && (
            <Text style={styles.hint}>
              Selected: {selectedLocationName}
            </Text>
          )}

          {/* GPS Checkbox - Only show if no internet but GPS enabled, and location not chosen from map */}
          {!isOnline && hasGPS && !selectedLocationName && (
            <View style={styles.gpsCheckboxContainer}>
              <TouchableOpacity
                style={styles.checkbox}
                onPress={() => {
                  setUseCurrentGPS(!useCurrentGPS);
                  if (!useCurrentGPS) {
                    handleUseCurrentGPS();
                  }
                }}
              >
                <Icon
                  name={useCurrentGPS ? 'check-box' : 'check-box-outline-blank'}
                  size={24}
                  color={useCurrentGPS ? '#1976d2' : '#9e9e9e'}
                />
                <Text style={styles.checkboxLabel}>
                  Use current GPS location (lat/lng)
                </Text>
              </TouchableOpacity>
              {useCurrentGPS && coordinates && (
                <Text style={[styles.hint, { color: '#4caf50', marginTop: 4 }]}>
                  ✓ GPS: {coordinates.lat.toFixed(6)}, {coordinates.lng.toFixed(6)}
                </Text>
              )}
            </View>
          )}
        </View>

        {/* Date & Time */}
        <View style={styles.section}>
          <Text style={styles.label}>Date & Time</Text>
          <Text style={styles.dateText}>
            {!isNaN(visitedDateTime.getTime()) 
              ? format(visitedDateTime, 'MMM dd, yyyy • HH:mm')
              : 'Invalid date'}
          </Text>
        </View>

        {/* Mode of Travel */}
        <View style={styles.section}>
          <Text style={styles.label}>Mode of Travel</Text>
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

        {/* Rating */}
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
                  color={star <= rating ? '#ffc107' : '#616161'}
                />
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Comment */}
        <View style={styles.section}>
          <Text style={styles.label}>Comment</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={comment}
            onChangeText={setComment}
            placeholder="Write about your experience..."
            placeholderTextColor="#9e9e9e"
            multiline
            numberOfLines={4}
          />
        </View>

        {/* Photos */}
        <View style={styles.section}>
          <Text style={styles.label}>Photos</Text>
          <TouchableOpacity
            style={styles.imagePickerButton}
            onPress={handleImagePicker}
            disabled={uploadingImages || images.length >= 10}
          >
            <Icon name="add-photo-alternate" size={24} color="#9e9e9e" />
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

        {/* Expenses Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.label}>Expenses</Text>
            <TouchableOpacity
              style={styles.addExpenseButton}
              onPress={() => navigation.navigate('AddExpense', { tripId, placeId })}
            >
              <Icon name="add" size={20} color="#1976d2" />
              <Text style={styles.addExpenseText}>Add Expense</Text>
            </TouchableOpacity>
          </View>
          {loadingExpenses ? (
            <ActivityIndicator size="small" color="#1976d2" style={{ marginTop: 16 }} />
          ) : expenses.length > 0 ? (
            <View style={styles.expensesList}>
              {expenses.map((expense) => (
                <View key={expense.expenseId} style={styles.expenseItem}>
                  <View style={styles.expenseHeader}>
                    <Text style={styles.expenseAmount}>
                      {expense.currency} {expense.amount.toFixed(2)}
                    </Text>
                    {expense.description && (
                      <Text style={styles.expenseDescription}>{expense.description}</Text>
                    )}
                  </View>
                  <Text style={styles.expenseDetails}>
                    Paid by: {expense.paidBy} • Split between {expense.splitBetween.length} person(s)
                  </Text>
                </View>
              ))}
            </View>
          ) : (
            <Text style={styles.emptyText}>No expenses added yet</Text>
          )}
        </View>

        {/* Save Button */}
        <View style={styles.actions}>
          <TouchableOpacity
            style={[
              styles.button,
              styles.saveButton,
              (!placeName.trim() || saving) && styles.saveButtonDisabled,
            ]}
            onPress={handleSave}
            disabled={saving || !placeName.trim()}
          >
            <Text style={styles.saveButtonText}>
              {saving ? 'Saving...' : 'Save Changes'}
            </Text>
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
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
  nextButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  nextButtonText: {
    color: '#1976d2',
    fontSize: 14,
    fontWeight: '600',
  },
  mapButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  gpsCheckboxContainer: {
    marginTop: 12,
  },
  checkbox: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  checkboxLabel: {
    fontSize: 14,
    color: '#fff',
    marginLeft: 8,
  },
  hint: {
    fontSize: 12,
    color: '#9e9e9e',
    marginTop: 4,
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
  input: {
    backgroundColor: 'transparent',
    paddingHorizontal: 0,
    paddingVertical: 10,
    fontSize: 14,
    color: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#9e9e9e',
    borderRadius: 0,
  },
  textArea: {
    minHeight: 100,
    textAlignVertical: 'top',
    borderBottomWidth: 1,
    borderBottomColor: '#9e9e9e',
    borderRadius: 0,
  },
  dateText: {
    fontSize: 14,
    color: '#fff',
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
  ratingContainer: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  starButton: {
    padding: 4,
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
  actions: {
    marginTop: 8,
  },
  button: {
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  saveButton: {
    backgroundColor: '#1976d2',
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  saveButtonDisabled: {
    opacity: 0.5,
  },
  errorText: {
    fontSize: 16,
    color: '#fff',
    textAlign: 'center',
    marginTop: 40,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  addExpenseButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#616161',
  },
  addExpenseText: {
    fontSize: 14,
    color: '#1976d2',
    fontWeight: '600',
  },
  expensesList: {
    marginTop: 8,
    gap: 12,
  },
  expenseItem: {
    backgroundColor: '#616161',
    borderRadius: 8,
    padding: 12,
  },
  expenseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  expenseAmount: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
  },
  expenseDescription: {
    fontSize: 14,
    color: '#9e9e9e',
    flex: 1,
    marginLeft: 12,
  },
  expenseDetails: {
    fontSize: 12,
    color: '#9e9e9e',
    marginTop: 4,
  },
  emptyText: {
    fontSize: 14,
    color: '#9e9e9e',
    fontStyle: 'italic',
    marginTop: 16,
    textAlign: 'center',
  },
});


