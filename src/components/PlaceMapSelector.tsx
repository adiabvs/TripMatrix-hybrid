import React, { useState, useEffect, useRef } from 'react';
import { View, StyleSheet, Alert, Text, Platform, Linking, ActivityIndicator } from 'react-native';
import { WebView } from 'react-native-webview';
import Geolocation from '@react-native-community/geolocation';
import { PermissionsAndroid } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';

interface PlaceMapSelectorProps {
  onLocationSelect: (coords: { lat: number; lng: number }, name?: string) => void;
  initialCoords?: { lat: number; lng: number };
  height?: number;
  onGetCurrentLocation?: () => void;
  placeName?: string;
}

export default function PlaceMapSelector({
  onLocationSelect,
  initialCoords,
  height = 300,
  placeName,
}: PlaceMapSelectorProps) {
  const [selectedCoords, setSelectedCoords] = useState<{ lat: number; lng: number } | null>(
    initialCoords || null
  );
  const [mapError, setMapError] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const webViewRef = useRef<WebView>(null);

  const handleGetGPSLocation = async (silent = true) => {
    // Check if permission is already granted
    let hasPermission = false;
    if (Platform.OS === 'android') {
      try {
        const checkResult = await PermissionsAndroid.check(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
        );
        if (checkResult) {
          hasPermission = true;
        } else {
          // Request permission
          const granted = await PermissionsAndroid.request(
            PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
            {
              title: 'Location Permission',
              message: 'TripMatrix needs access to your location to show your current position on the map.',
              buttonNeutral: 'Ask Me Later',
              buttonNegative: 'Cancel',
              buttonPositive: 'OK',
            }
          );
          hasPermission = granted === PermissionsAndroid.RESULTS.GRANTED;
        }
      } catch (err) {
        console.warn('Permission check/request error:', err);
        hasPermission = false;
      }
    } else {
      // iOS permissions are handled automatically via Info.plist
      hasPermission = true;
    }

    if (!hasPermission) {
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

    setLocationLoading(true);
    Geolocation.getCurrentPosition(
      (position) => {
        setLocationLoading(false);
        if (position && position.coords) {
          const { latitude, longitude } = position.coords;
          const coords = { lat: latitude, lng: longitude };
          setSelectedCoords(coords);
          // Only call onLocationSelect if we have valid coordinates
          if (!isNaN(latitude) && !isNaN(longitude)) {
            onLocationSelect(coords, 'Current Location');
            updateMapCenter(latitude, longitude);
          }
        }
      },
      (error) => {
        // Completely silent - don't log or show errors
        // Handle different error codes silently
        if (error.code === 1) { // PERMISSION_DENIED
          setLocationLoading(false);
          // Permission was denied - user can still use map
          return;
        } else if (error.code === 3) { // TIMEOUT
          // Silently try with less accuracy
          Geolocation.getCurrentPosition(
            (position) => {
              setLocationLoading(false);
              if (position && position.coords) {
                const { latitude, longitude } = position.coords;
                const coords = { lat: latitude, lng: longitude };
                setSelectedCoords(coords);
                // Only call onLocationSelect if we successfully got location
                if (!isNaN(latitude) && !isNaN(longitude)) {
                  onLocationSelect(coords, 'Current Location');
                  updateMapCenter(latitude, longitude);
                }
              }
            },
            () => {
              setLocationLoading(false);
              // Silently fail - user can still tap on map
            },
            {
              enableHighAccuracy: false, // Try with less accuracy
              timeout: 20000,
              maximumAge: 60000 // Accept older cached location
            }
          );
        } else {
          setLocationLoading(false);
        }
        // For all errors, silently fail - user can still tap on map
      },
      { 
        enableHighAccuracy: true, 
        timeout: 20000, // Increased timeout
        maximumAge: 30000 // Accept cached location up to 30 seconds old
      }
    );
  };

  useEffect(() => {
    if (initialCoords && webViewRef.current) {
      setSelectedCoords(initialCoords);
      updateMapCenter(initialCoords.lat, initialCoords.lng);
    } else {
      // Auto-get current location if no initial coords
      handleGetGPSLocation(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCoords]);

  // Update map marker popup when placeName changes
  useEffect(() => {
    if (selectedCoords && placeName && webViewRef.current) {
      webViewRef.current.injectJavaScript(`
        if (marker) {
          marker.bindPopup('<b>${placeName.replace(/'/g, "\\'")}</b>', { closeButton: false, className: 'custom-popup', autoClose: false, closeOnClick: false }).openPopup();
        }
        true;
      `);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placeName, selectedCoords]);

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
        // Pass undefined for name so parent can reverse geocode
        onLocationSelect(coords, undefined);
      }
    } catch (error) {
      console.error('Error parsing map message:', error);
    }
  };



  const html = generateMapHTML(selectedCoords, placeName);

  return (
    <View style={styles.container}>
      {mapError ? (
        <View style={[styles.mapErrorContainer, { height }]}>
          <Icon name="error-outline" size={48} color="#9e9e9e" />
          <Text style={styles.mapErrorText}>Map unavailable</Text>
          <Text style={styles.mapErrorSubtext}>
            Please enter coordinates manually
          </Text>
        </View>
      ) : (
        <>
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
          {locationLoading && (
            <View style={styles.locationLoadingOverlay}>
              <View style={styles.locationLoadingContainer}>
                <ActivityIndicator size="large" color="#1976d2" />
                <Text style={styles.locationLoadingText}>Getting location...</Text>
              </View>
            </View>
          )}
        </>
      )}
    </View>
  );
}

function generateMapHTML(selectedCoords: { lat: number; lng: number } | null, placeName?: string): string {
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
        .custom-popup {
          font-size: 14px;
          font-weight: 600;
          color: #1976d2;
        }
        .leaflet-popup-content-wrapper {
          background: rgba(255, 255, 255, 0.95);
          border-radius: 8px;
          box-shadow: 0 2px 8px rgba(0,0,0,0.3);
          padding: 8px 12px;
        }
        .leaflet-popup-content {
          margin: 0;
        }
      </style>
    </head>
    <body>
      <div id="map"></div>
      <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
      <script>
        let map, marker;
        
        function initMap() {
          map = L.map('map', {
            zoomControl: false,
            attributionControl: false
          }).setView([${centerLat}, ${centerLng}], ${selectedCoords ? '13' : '2'});
          
          // Satellite layer (Esri World Imagery - free, high quality)
          const satelliteLayer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
            attribution: '',
            maxZoom: 19
          }).addTo(map);
          
          // Add labels overlay (OpenStreetMap labels) to show place names, countries, cities
          const labelsLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '',
            maxZoom: 19,
            opacity: 0.5
          }).addTo(map);

          // Small, better marker
          const customIcon = L.divIcon({
            className: 'custom-marker',
            html: '<div style="background: #1976d2; width: 20px; height: 20px; border-radius: 50%; border: 2px solid white; box-shadow: 0 2px 6px rgba(0,0,0,0.4);"></div>',
            iconSize: [20, 20],
            iconAnchor: [10, 10],
            popupAnchor: [0, -10]
          });

          marker = L.marker([${centerLat}, ${centerLng}], { 
            draggable: true,
            icon: customIcon
          })
            .addTo(map)${placeName ? `.bindPopup('<b>${placeName.replace(/'/g, "\\'")}</b>', { closeButton: false, className: 'custom-popup', autoClose: false, closeOnClick: false }).openPopup()` : ''}
            .on('dragend', function(e) {
              const pos = marker.getLatLng();
              ${placeName ? `marker.bindPopup('<b>${placeName.replace(/'/g, "\\'")}</b>', { closeButton: false, className: 'custom-popup', autoClose: false, closeOnClick: false }).openPopup();` : ''}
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
            ${placeName ? `marker.bindPopup('<b>${placeName.replace(/'/g, "\\'")}</b>', { closeButton: false, className: 'custom-popup', autoClose: false, closeOnClick: false }).openPopup();` : ''}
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
    flex: 1,
    width: '100%',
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
    height: '100%',
    backgroundColor: '#424242',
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
  locationLoadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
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
});
