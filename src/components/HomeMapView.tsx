import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, Text, Platform, PermissionsAndroid } from 'react-native';
import { WebView } from 'react-native-webview';
import Geolocation from '@react-native-community/geolocation';
import type { TripPlace, TripRoute, Trip } from '@types';
import { useTheme } from '@theme';
import Icon from 'react-native-vector-icons/MaterialIcons';

interface HomeMapViewProps {
  places: TripPlace[];
  routes: TripRoute[];
  trips?: Trip[];
  onTripMarkerClick?: (trip: Trip, coords: { lat: number; lng: number }) => void;
  height?: number;
}

/**
 * HomeMapView - Satellite map view for home screen
 */
export default function HomeMapView({ places, routes, trips = [], onTripMarkerClick, height = 400 }: HomeMapViewProps) {
  const { colors } = useTheme();
  const webViewRef = useRef<WebView>(null);
  const [mapError, setMapError] = useState(false);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locationLoading, setLocationLoading] = useState(true);

  // Get user location or use random location
  useEffect(() => {
    getInitialLocation();
  }, []);

  const getInitialLocation = async () => {
    try {
      // Request permission
      if (Platform.OS === 'android') {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
        );
        if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
          // Use random location
          setUserLocation(getRandomLocation());
          setLocationLoading(false);
          return;
        }
      }

      // Get current location
      Geolocation.getCurrentPosition(
        (position) => {
          if (position && position.coordinates) {
            setUserLocation({
              lat: position.coordinates.latitude,
              lng: position.coordinates.longitude,
            });
          } else {
            setUserLocation(getRandomLocation());
          }
          setLocationLoading(false);
        },
        (error) => {
          console.log('Location error, using random location:', error);
          // Use random location if GPS fails
          setUserLocation(getRandomLocation());
          setLocationLoading(false);
        },
        {
          enableHighAccuracy: false,
          timeout: 5000,
          maximumAge: 60000,
        }
      );
    } catch (error) {
      console.log('Location permission error, using random location:', error);
      setUserLocation(getRandomLocation());
      setLocationLoading(false);
    }
  };

  // Get random location (fallback)
  const getRandomLocation = (): { lat: number; lng: number } => {
    // Random locations around the world
    const locations = [
      { lat: 40.7128, lng: -74.0060 }, // New York
      { lat: 51.5074, lng: -0.1278 }, // London
      { lat: 35.6762, lng: 139.6503 }, // Tokyo
      { lat: -33.8688, lng: 151.2093 }, // Sydney
      { lat: 48.8566, lng: 2.3522 }, // Paris
      { lat: 25.2048, lng: 55.2708 }, // Dubai
    ];
    return locations[Math.floor(Math.random() * locations.length)];
  };

  // Validate coordinates
  const validPlaces = places.filter(
    (place) =>
      place.coordinates &&
      typeof place.coordinates.lat === 'number' &&
      typeof place.coordinates.lng === 'number' &&
      !isNaN(place.coordinates.lat) &&
      !isNaN(place.coordinates.lng) &&
      place.coordinates.lat !== 0 &&
      place.coordinates.lng !== 0
  );

  // Note: HTML is set via source prop, not injected

  if (locationLoading) {
    return (
      <View style={[styles.container, styles.errorContainer, { height }]}>
        <Icon name="location-searching" size={48} color={colors.textTertiary} />
        <Text style={[styles.errorText, { color: colors.textSecondary }]}>
          Loading map...
        </Text>
      </View>
    );
  }

  if (mapError) {
    return (
      <View style={[styles.container, styles.errorContainer, { height }]}>
        <Icon name="error-outline" size={64} color={colors.textTertiary} />
        <Text style={[styles.errorText, { color: colors.textSecondary }]}>
          Map unavailable
        </Text>
      </View>
    );
  }

  if (!userLocation) {
    return (
      <View style={[styles.container, styles.errorContainer, { height }]}>
        <Icon name="public" size={64} color={colors.textTertiary} />
        <Text style={[styles.errorText, { color: colors.textSecondary }]}>
          Initializing map...
        </Text>
      </View>
    );
  }

  const handleMapMessage = (event: any) => {
    try {
      const messageData = event.nativeEvent?.data || event.nativeEvent?.url;
      if (!messageData) {
        console.log('No message data received');
        return;
      }
      
      const data = typeof messageData === 'string' ? JSON.parse(messageData) : messageData;
      console.log('Received map message:', data);
      
      if (data.type === 'tripMarkerClick' && onTripMarkerClick) {
        const trip = trips.find(t => t.tripId === data.tripId);
        console.log('Found trip:', trip?.title);
        if (trip) {
          const coords = data.lat && data.lng 
            ? { lat: data.lat, lng: data.lng }
            : (trip as Trip & { startLocationCoords?: { lat: number; lng: number } }).startLocationCoords || { lat: 0, lng: 0 };
          console.log('Calling onTripMarkerClick with coords:', coords);
          onTripMarkerClick(trip, coords);
        } else {
          console.log('Trip not found for ID:', data.tripId);
        }
      }
    } catch (error) {
      console.error('Error parsing map message:', error, event.nativeEvent);
    }
  };

  const html = generateMapHTML(userLocation, trips, onTripMarkerClick, places);

  return (
    <View style={[styles.container, { height }]}>
      <WebView
        ref={webViewRef}
        source={{ html }}
        style={styles.webview}
        onMessage={handleMapMessage}
        onError={(error) => {
          console.error('WebView error:', error);
          setMapError(true);
        }}
        onLoadEnd={() => {
          console.log('WebView loaded successfully');
        }}
        javaScriptEnabled={true}
        domStorageEnabled={true}
        startInLoadingState={true}
        scalesPageToFit={true}
        androidHardwareAccelerationDisabled={false}
        originWhitelist={['*']}
      />
    </View>
  );
}

function generateMapHTML(
  centerLocation: { lat: number; lng: number },
  trips: Trip[],
  onTripMarkerClick?: (trip: Trip) => void,
  places?: TripPlace[]
): string {
  // Generate markers for places (visited locations)
  const validPlaces = (places || []).filter(
    (place) =>
      place.coordinates &&
      typeof place.coordinates.lat === 'number' &&
      typeof place.coordinates.lng === 'number' &&
      !isNaN(place.coordinates.lat) &&
      !isNaN(place.coordinates.lng) &&
      place.coordinates.lat !== 0 &&
      place.coordinates.lng !== 0
  );

  // Use first place as center if available, otherwise use provided centerLocation
  const mapCenterLat = validPlaces.length > 0 
    ? validPlaces[0].coordinates.lat 
    : centerLocation.lat;
  const mapCenterLng = validPlaces.length > 0 
    ? validPlaces[0].coordinates.lng 
    : centerLocation.lng;
  
  // Calculate zoom level - country level (around zoom 5-6) or closer if we have places
  const zoomLevel = validPlaces.length > 0 ? 10 : 5;

  const placeMarkers = validPlaces
    .map((place, index) => {
      const lat = place.coordinates.lat;
      const lng = place.coordinates.lng;
      const name = place.name || `Place ${index + 1}`;
      return `
        const placeMarker${index} = L.marker([${lat}, ${lng}], {
          icon: L.divIcon({
            className: 'place-marker',
            html: '<div style="background: #1976d2; width: 24px; height: 24px; border-radius: 50%; border: 2px solid white; box-shadow: 0 2px 8px rgba(0,0,0,0.4); cursor: pointer;"></div>',
            iconSize: [24, 24],
            iconAnchor: [12, 12]
          })
        })
          .addTo(map)
          .bindPopup('${name.replace(/'/g, "\\'")}');
        allMarkers.push(placeMarker${index});
      `;
    })
    .join('\n');

  // Generate markers for trip start locations
  const tripMarkers = trips
    .filter(trip => {
      const tripWithCoords = trip as Trip & { startLocationCoords?: { lat: number; lng: number } };
      return tripWithCoords.startLocationCoords && 
             tripWithCoords.startLocationCoords.lat !== 0 && 
             tripWithCoords.startLocationCoords.lng !== 0;
    })
    .map((trip, index) => {
      const tripWithCoords = trip as Trip & { startLocationCoords?: { lat: number; lng: number } };
      const coords = tripWithCoords.startLocationCoords || { lat: 0, lng: 0 };
      const lat = coords.lat;
      const lng = coords.lng;
      const tripId = trip.tripId;
      
      return `
        const tripMarker${index} = L.marker([${lat}, ${lng}], {
          icon: L.divIcon({
            className: 'trip-marker',
            html: '<div style="background: #800000; width: 28px; height: 28px; border-radius: 50%; border: 3px solid white; box-shadow: 0 3px 10px rgba(0,0,0,0.5); cursor: pointer; display: flex; align-items: center; justify-content: center; position: relative;"><svg style="width: 16px; height: 16px; fill: white;" viewBox="0 0 24 24"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/></svg></div>',
            iconSize: [28, 28],
            iconAnchor: [14, 14]
          })
        })
          .addTo(map)
          .on('click', function(e) {
            try {
              if (e.originalEvent) {
                e.originalEvent.stopPropagation();
                e.originalEvent.preventDefault();
              }
              const message = {
                type: 'tripMarkerClick',
                tripId: '${tripId}',
                lat: ${lat},
                lng: ${lng}
              };
              if (window.ReactNativeWebView) {
                window.ReactNativeWebView.postMessage(JSON.stringify(message));
              } else {
                // Fallback for debugging
                console.log('Marker clicked:', message);
                alert('Marker clicked: ' + '${tripId}');
              }
            } catch (error) {
              console.error('Error in marker click:', error);
            }
          })
          .on('mouseover', function() {
            this.setIcon(L.divIcon({
              className: 'trip-marker',
              html: '<div style="background: #9d0000; width: 30px; height: 30px; border-radius: 50%; border: 3px solid white; box-shadow: 0 3px 10px rgba(0,0,0,0.5); cursor: pointer; display: flex; align-items: center; justify-content: center; position: relative;"><svg style="width: 18px; height: 18px; fill: white;" viewBox="0 0 24 24"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/></svg></div>',
              iconSize: [30, 30],
              iconAnchor: [15, 15]
            }));
          })
          .on('mouseout', function() {
            this.setIcon(L.divIcon({
              className: 'trip-marker',
              html: '<div style="background: #800000; width: 28px; height: 28px; border-radius: 50%; border: 3px solid white; box-shadow: 0 3px 10px rgba(0,0,0,0.5); cursor: pointer; display: flex; align-items: center; justify-content: center; position: relative;"><svg style="width: 16px; height: 16px; fill: white;" viewBox="0 0 24 24"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/></svg></div>',
              iconSize: [28, 28],
              iconAnchor: [14, 14]
            }));
          });
        allMarkers.push(tripMarker${index});
      `;
    })
    .join('\n');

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
        function initMap() {
          const map = L.map('map', {
            zoomControl: false,
            attributionControl: false
          }).setView([${mapCenterLat}, ${mapCenterLng}], ${zoomLevel});
          
          // Satellite layer (Esri World Imagery)
          L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
            attribution: '',
            maxZoom: 19
          }).addTo(map);

          const allMarkers = [];
          ${placeMarkers}
          ${tripMarkers}

          // Fit bounds to show all markers if we have multiple, otherwise use center
          if (allMarkers.length > 1) {
            const group = new L.featureGroup(allMarkers);
            map.fitBounds(group.getBounds().pad(0.1));
          } else if (allMarkers.length === 1) {
            const marker = allMarkers[0];
            const latlng = marker.getLatLng();
            map.setView([latlng.lat, latlng.lng], 10);
          } else {
            map.setView([${mapCenterLat}, ${mapCenterLng}], ${zoomLevel});
          }
          
          // Enable pinch-to-zoom but disable other zoom methods
          // touchZoom enables pinch-to-zoom gestures
          map.touchZoom.enable();
          map.doubleClickZoom.disable();
          map.scrollWheelZoom.disable();
          map.boxZoom.disable();
          map.keyboard.disable();
        }

        window.onload = initMap;
      </script>
    </body>
    </html>
  `;
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    position: 'relative',
  },
  webview: {
    backgroundColor: 'transparent',
  },
  errorContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    marginTop: 12,
    fontSize: 14,
    fontWeight: '500',
  },
});

