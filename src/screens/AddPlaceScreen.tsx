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

type AddPlaceRouteProp = NavigationRouteProp<RootStackParamList, 'AddPlace'>;
type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function AddPlaceScreen() {
  const route = useRoute<AddPlaceRouteProp>();
  const navigation = useNavigation<NavigationProp>();
  const { tripId } = route.params;
  const { user } = useAuth();

  const [placeName, setPlaceName] = useState('');
  const [coordinates, setCoordinates] = useState<{ lat: number; lng: number } | null>(null);
  const [manualLat, setManualLat] = useState('');
  const [manualLng, setManualLng] = useState('');
  const [showMap, setShowMap] = useState(false);
  const [showManualCoords, setShowManualCoords] = useState(false);
  const [visitedDateTime, setVisitedDateTime] = useState(new Date());
  const [modeOfTravel, setModeOfTravel] = useState<ModeOfTravel | null>(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [images, setImages] = useState<Array<{ url: string; isPublic: boolean }>>([]);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [loading, setLoading] = useState(false);
  const [geocoding, setGeocoding] = useState(false);

  const modes: ModeOfTravel[] = ['walk', 'bike', 'car', 'train', 'bus', 'flight'];
  const modeLabels: Record<ModeOfTravel, string> = {
    walk: 'Walk',
    bike: 'Bike',
    car: 'Car',
    train: 'Train',
    bus: 'Bus',
    flight: 'Flight',
  };

  const handleLocationSelect = (coords: { lat: number; lng: number }, name?: string) => {
    setCoordinates(coords);
    if (name) setPlaceName(name);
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

    // For offline, coordinates are optional
    const isOnline = await ApiService.isOnline();
    if (!isOnline && !coordinates) {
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

    await submitPlace(coordinates);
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
      });

      // Navigate back - the TripDetailScreen will reload and show the new place
      if (!isOnline) {
        Alert.alert(
          'Step Added (Offline)',
          coords 
            ? 'Your step has been saved locally and will sync when you go online.'
            : 'Your step has been saved locally without coordinates. You can add coordinates later when online.',
          [{ text: 'OK', onPress: () => navigation.goBack() }]
        );
      } else {
        navigation.goBack();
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

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Add Step</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Date & Time *</Text>
        <Text style={styles.dateText}>{format(visitedDateTime, 'MMM dd, yyyy HH:mm')}</Text>
        <Text style={styles.hint}>Using current date/time</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Place Name *</Text>
        <View style={styles.nameInputContainer}>
          <TextInput
            style={[styles.input, styles.nameInput]}
            value={placeName}
            onChangeText={setPlaceName}
            placeholder="Enter place name (e.g., Paris, France)"
          />
          <TouchableOpacity
            style={[styles.geocodeButton, geocoding && styles.geocodeButtonDisabled]}
            onPress={handleGeocodePlace}
            disabled={geocoding || !placeName.trim()}
          >
            {geocoding ? (
              <ActivityIndicator size="small" color="#1976d2" />
            ) : (
              <Icon name="search" size={20} color="#1976d2" />
            )}
          </TouchableOpacity>
        </View>
        <Text style={styles.hint}>
          💡 Enter place name and tap search to get coordinates automatically (online only)
        </Text>

        {/* Map Selector - Optional */}
        <TouchableOpacity
          style={styles.toggleButton}
          onPress={() => setShowMap(!showMap)}
        >
          <Icon name={showMap ? "keyboard-arrow-up" : "keyboard-arrow-down"} size={24} color="#1976d2" />
          <Text style={styles.toggleButtonText}>
            {showMap ? 'Hide Map' : 'Show Map (Optional)'}
          </Text>
        </TouchableOpacity>

        {showMap && (
          <View style={styles.mapContainer}>
            <PlaceMapSelector
              onLocationSelect={handleLocationSelect}
              height={300}
            />
            <Text style={styles.hint}>
              💡 Tap on the map to select location, use GPS button, or search for a place.
            </Text>
          </View>
        )}

        {/* Manual Coordinates - For Offline */}
        <TouchableOpacity
          style={styles.toggleButton}
          onPress={() => setShowManualCoords(!showManualCoords)}
        >
          <Icon name={showManualCoords ? "keyboard-arrow-up" : "keyboard-arrow-down"} size={24} color="#1976d2" />
          <Text style={styles.toggleButtonText}>
            {showManualCoords ? 'Hide Manual Coordinates' : 'Enter Coordinates Manually (Optional)'}
          </Text>
        </TouchableOpacity>

        {showManualCoords && (
          <View style={styles.coordsContainer}>
            <View style={styles.coordsRow}>
              <View style={styles.coordInputWrapper}>
                <Text style={styles.coordLabel}>Latitude</Text>
                <TextInput
                  style={styles.coordInput}
                  value={manualLat}
                  onChangeText={setManualLat}
                  placeholder="e.g., 48.8566"
                  keyboardType="numeric"
                />
              </View>
              <View style={styles.coordInputWrapper}>
                <Text style={styles.coordLabel}>Longitude</Text>
                <TextInput
                  style={styles.coordInput}
                  value={manualLng}
                  onChangeText={setManualLng}
                  placeholder="e.g., 2.3522"
                  keyboardType="numeric"
                />
              </View>
            </View>
            {coordinates && (
              <Text style={[styles.hint, { color: '#4caf50', marginTop: 8 }]}>
                ✓ Coordinates set: {coordinates.lat.toFixed(4)}, {coordinates.lng.toFixed(4)}
              </Text>
            )}
            <Text style={styles.hint}>
              💡 Useful when offline. Coordinates will be used to show location on map.
            </Text>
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
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    backgroundColor: '#fff',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  title: {
    fontSize: 24,
    fontWeight: '600',
    color: '#212121',
  },
  section: {
    backgroundColor: '#fff',
    padding: 16,
    marginTop: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#212121',
    marginBottom: 8,
  },
  dateText: {
    fontSize: 16,
    color: '#212121',
    marginBottom: 4,
  },
  hint: {
    fontSize: 12,
    color: '#757575',
  },
  input: {
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: '#212121',
    marginTop: 8,
  },
  textArea: {
    minHeight: 100,
    textAlignVertical: 'top',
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
    borderWidth: 2,
    borderColor: '#e0e0e0',
    backgroundColor: '#fff',
  },
  modeButtonSelected: {
    borderColor: '#1976d2',
    backgroundColor: '#e3f2fd',
  },
  modeText: {
    fontSize: 14,
    color: '#212121',
  },
  modeTextSelected: {
    color: '#1976d2',
    fontWeight: '600',
  },
  imagePickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#e0e0e0',
    borderRadius: 8,
    marginTop: 8,
    gap: 8,
  },
  imagePickerText: {
    fontSize: 14,
    color: '#757575',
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
    fontSize: 16,
    fontWeight: '600',
  },
  cancelButton: {
    backgroundColor: '#f5f5f5',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  cancelButtonText: {
    color: '#757575',
    fontSize: 16,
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
    backgroundColor: '#fff',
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
  mapContainer: {
    marginTop: 12,
  },
  coordsContainer: {
    marginTop: 12,
    padding: 12,
    backgroundColor: '#f5f5f5',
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
    backgroundColor: '#fff',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#212121',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  submitButtonDisabled: {
    opacity: 0.5,
  },
});


