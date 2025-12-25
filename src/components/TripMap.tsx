import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, Text } from 'react-native';
import { WebView } from 'react-native-webview';
import type { TripRoute, TripPlace, ModeOfTravel } from '@types';

interface TripMapProps {
  routes: TripRoute[];
  places: TripPlace[];
  height?: number;
}

const modeColors: Record<ModeOfTravel, string> = {
  walk: '#22c55e',
  bike: '#3b82f6',
  car: '#ef4444',
  train: '#8b5cf6',
  bus: '#f59e0b',
  flight: '#ec4899',
};

export default function TripMap({ routes, places, height = 400 }: TripMapProps) {
  const webViewRef = useRef<WebView>(null);
  const [mapError, setMapError] = useState(false);

  // Validate coordinates before rendering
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

  useEffect(() => {
    if (validPlaces.length > 0 && webViewRef.current) {
      // Update map when places change
      const html = generateMapHTML(validPlaces, routes);
      webViewRef.current.injectJavaScript(`
        document.body.innerHTML = \`${html.replace(/`/g, '\\`')}\`;
        initMap();
      `);
    }
  }, [validPlaces, routes]);

  if (places.length === 0) {
    return null;
  }

  if (validPlaces.length === 0) {
    return (
      <View style={[styles.container, styles.errorContainer, { height }]}>
        <Text style={styles.errorText}>No valid locations to display</Text>
      </View>
    );
  }

  if (mapError) {
    return (
      <View style={[styles.container, styles.errorContainer, { height }]}>
        <Text style={styles.errorText}>Map unavailable</Text>
        <Text style={styles.errorSubtext}>
          {places.length} place{places.length > 1 ? 's' : ''} visited
        </Text>
      </View>
    );
  }

  const html = generateMapHTML(validPlaces, routes);

  return (
    <View style={[styles.container, { height }]}>
      <WebView
        ref={webViewRef}
        source={{ html }}
        style={styles.map}
        onError={() => setMapError(true)}
        javaScriptEnabled={true}
        domStorageEnabled={true}
        startInLoadingState={true}
        scalesPageToFit={true}
      />
    </View>
  );
}

function generateMapHTML(places: TripPlace[], routes: TripRoute[]): string {
  if (places.length === 0) return '';

  const centerLat = places[0].coordinates.lat;
  const centerLng = places[0].coordinates.lng;

  // Generate markers
  const markers = places
    .map((place, index) => {
      const lat = place.coordinates.lat;
      const lng = place.coordinates.lng;
      const name = place.name || `Place ${index + 1}`;
      const comment = place.comment || '';
      return `
        const marker${index} = L.marker([${lat}, ${lng}])
          .addTo(map)
          .bindPopup('<b>${escapeHtml(name)}</b>${comment ? '<br>' + escapeHtml(comment) : ''}');
        allMarkers.push(marker${index});
      `;
    })
    .join('\n');

  // Generate polylines between consecutive places
  const polylines = places
    .map((place, index) => {
      if (index === 0) return null;
      const prevPlace = places[index - 1];
      const color = place.modeOfTravel ? modeColors[place.modeOfTravel] : '#9ca3af';
      const dashArray = place.modeOfTravel === 'flight' ? '[10, 10]' : 'null';
      const lat = place.coordinates.lat;
      const lng = place.coordinates.lng;
      return `
        L.polyline(
          [[${prevPlace.coordinates.lat}, ${prevPlace.coordinates.lng}], [${lat}, ${lng}]],
          { color: '${color}', weight: 4, dashArray: ${dashArray} }
        ).addTo(map);
      `;
    })
    .filter(Boolean)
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
        function escapeHtml(text) {
          const div = document.createElement('div');
          div.textContent = text;
          return div.innerHTML;
        }

        function initMap() {
          const map = L.map('map').setView([${centerLat}, ${centerLng}], 10);
          
          // Use satellite imagery (Esri World Imagery - free, high quality)
          L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
            attribution: '© <a href="https://www.esri.com/">Esri</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
            maxZoom: 19
          }).addTo(map);

          const allMarkers = [];
          ${markers}
          ${polylines}

          // Fit bounds to show all markers
          if (allMarkers.length > 1) {
            const group = new L.featureGroup(allMarkers);
            map.fitBounds(group.getBounds().pad(0.1));
          } else if (allMarkers.length === 1) {
            map.setView([${centerLat}, ${centerLng}], 13);
          }
        }

        window.onload = initMap;
      </script>
    </body>
    </html>
  `;
}

function escapeHtml(text: string): string {
  const map: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;',
  };
  return text.replace(/[&<>"']/g, (m) => map[m]);
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  map: {
    width: '100%',
    height: '100%',
    backgroundColor: '#f5f5f5',
  },
  errorContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  errorText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#757575',
    marginBottom: 4,
  },
  errorSubtext: {
    fontSize: 12,
    color: '#9e9e9e',
  },
});
