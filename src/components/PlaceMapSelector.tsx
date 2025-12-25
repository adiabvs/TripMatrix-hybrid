import React, { useState, useEffect, useRef } from 'react';
import { View, TextInput, TouchableOpacity, StyleSheet, Alert, Text, ActivityIndicator, Platform, Linking } from 'react-native';
import { WebView } from 'react-native-webview';
import Geolocation from '@react-native-community/geolocation';
import { PermissionsAndroid } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import API_URL from '@config/api';

interface PlaceMapSelectorProps {
  onLocationSelect: (coords: { lat: number; lng: number }, name?: string) => void;
  initialCoords?: { lat: number; lng: number };
  height?: number;
}

export default function PlaceMapSelector({
  onLocationSelect,
  initialCoords,
  height = 300,
}: PlaceMapSelectorProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [selectedCoords, setSelectedCoords] = useState<{ lat: number; lng: number } | null>(
    initialCoords || null
  );
  const [mapError, setMapError] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const webViewRef = useRef<WebView>(null);

  useEffect(() => {
    if (initialCoords && webViewRef.current) {
      setSelectedCoords(initialCoords);
      updateMapCenter(initialCoords.lat, initialCoords.lng);
    }
  }, [initialCoords]);

  const updateMapCenter = (lat: number, lng: number) => {
    if (webViewRef.current) {
      webViewRef.current.injectJavaScript(`
        map.setView([${lat}, ${lng}], 13);
        marker.setLatLng([${lat}, ${lng}]);
      `);
    }
  };

  const handleMapMessage = (event: any) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === 'mapClick') {
        const coords = { lat: data.lat, lng: data.lng };
        setSelectedCoords(coords);
        onLocationSelect(coords);
      }
    } catch (error) {
      console.error('Error parsing map message:', error);
    }
  };

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;

    setIsSearching(true);
    try {
      const response = await fetch(
        `${API_URL}/api/geocoding/search?q=${encodeURIComponent(searchQuery)}&limit=5`
      );
      const data = await response.json();

      if (data.success && data.data && data.data.length > 0) {
        const result = data.data[0];
        const lat = parseFloat(result.lat);
        const lng = parseFloat(result.lon);
        const coords = { lat, lng };
        setSelectedCoords(coords);
        onLocationSelect(coords, result.display_name);
        updateMapCenter(lat, lng);
      } else {
        Alert.alert('No results', 'No places found for your search');
      }
    } catch (error) {
      console.error('Search error:', error);
      Alert.alert('Error', 'Failed to search for places');
    } finally {
      setIsSearching(false);
    }
  };

  const requestLocationPermission = async (): Promise<boolean> => {
    if (Platform.OS === 'android') {
      try {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          {
            title: 'Location Permission',
            message: 'TripMatrix needs access to your location to automatically detect where you are.',
            buttonNeutral: 'Ask Me Later',
            buttonNegative: 'Cancel',
            buttonPositive: 'OK',
          }
        );
        return granted === PermissionsAndroid.RESULTS.GRANTED;
      } catch (err) {
        console.warn('Permission request error:', err);
        return false;
      }
    }
    // iOS permissions are handled automatically via Info.plist
    return true;
  };

  const handleGetGPSLocation = async (silent = false) => {
    if (!silent) {
      setGpsLoading(true);
      setGpsError(null);
    }

    // Request permission first
    const hasPermission = await requestLocationPermission();
    if (!hasPermission) {
      setGpsLoading(false);
      if (!silent) {
        Alert.alert(
          'Location Permission Required',
          'Please enable location permissions in your device settings to use GPS.',
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Open Settings',
              onPress: () => {
                if (Platform.OS === 'android') {
                  Linking.openSettings();
                } else {
                  Linking.openURL('app-settings:');
                }
              },
            },
          ]
        );
      }
      return;
    }

    Geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        const coords = { lat: latitude, lng: longitude };
        setSelectedCoords(coords);
        onLocationSelect(coords, 'Current Location');
        updateMapCenter(latitude, longitude);
        setGpsLoading(false);
        setGpsError(null);
      },
      (error) => {
        console.error('GPS error:', error);
        setGpsLoading(false);
        
        let errorMessage = 'Failed to get your location.';
        if (error.code === 1) {
          // PERMISSION_DENIED
          errorMessage = 'Location permission denied. Please enable it in settings.';
        } else if (error.code === 2) {
          // POSITION_UNAVAILABLE
          errorMessage = 'Location unavailable. Please try again or select location manually.';
        } else if (error.code === 3) {
          // TIMEOUT
          errorMessage = 'Location request timed out. Please try again or select location manually.';
        }

        setGpsError(errorMessage);
        
        if (!silent) {
          Alert.alert(
            'Location Error',
            errorMessage,
            [
              { text: 'OK', style: 'default' },
              {
                text: 'Open Settings',
                onPress: () => {
                  if (Platform.OS === 'android') {
                    Linking.openSettings();
                  } else {
                    Linking.openURL('app-settings:');
                  }
                },
              },
            ]
          );
        }
      },
      { 
        enableHighAccuracy: true, 
        timeout: 15000, // Increased timeout
        maximumAge: 10000 // Use cached location if available
      }
    );
  };

  const html = generateMapHTML(selectedCoords);

  return (
    <View style={styles.container}>
      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search for a place..."
          onSubmitEditing={handleSearch}
          returnKeyType="search"
        />
        <TouchableOpacity
          style={styles.searchButton}
          onPress={handleSearch}
          disabled={isSearching || !searchQuery.trim()}
        >
          {isSearching ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Icon name="search" size={20} color="#fff" />
          )}
        </TouchableOpacity>
      </View>
      <TouchableOpacity 
        style={[styles.gpsButton, gpsLoading && styles.gpsButtonLoading]} 
        onPress={() => handleGetGPSLocation(false)}
        disabled={gpsLoading}
      >
        {gpsLoading ? (
          <ActivityIndicator size="small" color="#fff" />
        ) : (
          <Icon name="my-location" size={20} color="#fff" />
        )}
        <Text style={styles.gpsButtonText}>
          {gpsLoading ? 'Getting Location...' : 'Use GPS'}
        </Text>
      </TouchableOpacity>
      {gpsError && !gpsLoading && (
        <Text style={styles.gpsErrorText}>{gpsError}</Text>
      )}
      {mapError ? (
        <View style={[styles.mapErrorContainer, { height }]}>
          <Icon name="error-outline" size={48} color="#9e9e9e" />
          <Text style={styles.mapErrorText}>Map unavailable</Text>
          <Text style={styles.mapErrorSubtext}>
            Please enter coordinates manually or use search
          </Text>
        </View>
      ) : (
        <WebView
          ref={webViewRef}
          source={{ html }}
          style={[styles.map, { height }]}
          onMessage={handleMapMessage}
          onError={() => setMapError(true)}
          javaScriptEnabled={true}
          domStorageEnabled={true}
          startInLoadingState={true}
          scalesPageToFit={true}
        />
      )}
      {!mapError && (
        <Text style={styles.hint}>💡 Tap on the map to set location, search, or use GPS</Text>
      )}
    </View>
  );
}

function generateMapHTML(selectedCoords: { lat: number; lng: number } | null): string {
  const centerLat = selectedCoords?.lat || 20;
  const centerLng = selectedCoords?.lng || 0;

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
      <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        html, body, #map { width: 100%; height: 100%; }
      </style>
    </head>
    <body>
      <div id="map"></div>
      <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
      <script>
        let map, marker;
        
        function initMap() {
          map = L.map('map', {
            zoomControl: true,
            attributionControl: true
          }).setView([${centerLat}, ${centerLng}], ${selectedCoords ? '13' : '2'});
          
          // Satellite layer (Esri World Imagery - free, high quality)
          L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
            attribution: '© <a href="https://www.esri.com/">Esri</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
            maxZoom: 19
          }).addTo(map);

          // Custom marker with better styling
          const customIcon = L.divIcon({
            className: 'custom-marker',
            html: '<div style="background: #1976d2; width: 30px; height: 30px; border-radius: 50% 50% 50% 0; transform: rotate(-45deg); border: 3px solid white; box-shadow: 0 2px 8px rgba(0,0,0,0.3);"></div><div style="position: absolute; top: 6px; left: 6px; width: 12px; height: 12px; background: white; border-radius: 50%; transform: rotate(45deg);"></div>',
            iconSize: [30, 30],
            iconAnchor: [15, 30],
            popupAnchor: [0, -30]
          });

          marker = L.marker([${centerLat}, ${centerLng}], { 
            draggable: true,
            icon: customIcon
          })
            .addTo(map)
            .on('dragend', function(e) {
              const pos = marker.getLatLng();
              window.ReactNativeWebView.postMessage(JSON.stringify({
                type: 'mapClick',
                lat: pos.lat,
                lng: pos.lng
              }));
            });

          map.on('click', function(e) {
            const lat = e.latlng.lat;
            const lng = e.latlng.lng;
            marker.setLatLng([lat, lng]);
            window.ReactNativeWebView.postMessage(JSON.stringify({
              type: 'mapClick',
              lat: lat,
              lng: lng
            }));
          });
        }

        window.onload = initMap;
      </script>
    </body>
    </html>
  `;
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  searchContainer: {
    flexDirection: 'row',
    marginBottom: 8,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: '#212121',
  },
  searchButton: {
    backgroundColor: '#1976d2',
    borderRadius: 8,
    padding: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  gpsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4caf50',
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
    gap: 8,
  },
  gpsButtonLoading: {
    opacity: 0.7,
  },
  gpsErrorText: {
    fontSize: 12,
    color: '#d32f2f',
    marginTop: 4,
    marginBottom: 8,
    textAlign: 'center',
  },
  gpsButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  map: {
    width: '100%',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    backgroundColor: '#f5f5f5',
  },
  hint: {
    fontSize: 12,
    color: '#9e9e9e',
    marginTop: 8,
    textAlign: 'center',
  },
  mapErrorContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    padding: 16,
  },
  mapErrorText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#757575',
    marginTop: 12,
    marginBottom: 4,
  },
  mapErrorSubtext: {
    fontSize: 12,
    color: '#9e9e9e',
    textAlign: 'center',
  },
});
