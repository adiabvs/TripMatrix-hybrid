import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, Text, Dimensions } from 'react-native';
import { WebView } from 'react-native-webview';
import type { TripPlace, TripRoute } from '@types';
import { useTheme } from '@theme';
import Icon from 'react-native-vector-icons/MaterialIcons';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface GlobeViewProps {
  places: TripPlace[];
  routes: TripRoute[];
  height?: number;
}

/**
 * GlobeView - Interactive 3D satellite globe with trip markers
 */
export default function GlobeView({ places, routes, height = 400 }: GlobeViewProps) {
  const { colors } = useTheme();
  const webViewRef = useRef<WebView>(null);
  const [globeError, setGlobeError] = useState(false);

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
      // Update globe when places change
      const html = generateGlobeHTML(validPlaces, routes);
      webViewRef.current.injectJavaScript(`
        document.body.innerHTML = \`${html.replace(/`/g, '\\`')}\`;
        initGlobe();
      `);
    }
  }, [validPlaces, routes]);

  if (validPlaces.length === 0) {
    return (
      <View style={[styles.container, styles.errorContainer, { height }]}>
        <Icon name="public" size={64} color={colors.textTertiary} />
        <Text style={[styles.errorText, { color: colors.textSecondary }]}>
          No locations to display
        </Text>
      </View>
    );
  }

  if (globeError) {
    return (
      <View style={[styles.container, styles.errorContainer, { height }]}>
        <Icon name="error-outline" size={64} color={colors.textTertiary} />
        <Text style={[styles.errorText, { color: colors.textSecondary }]}>
          Globe unavailable
        </Text>
        <Text style={[styles.errorSubtext, { color: colors.textTertiary }]}>
          {places.length} place{places.length > 1 ? 's' : ''} visited
        </Text>
      </View>
    );
  }

  const html = generateGlobeHTML(validPlaces, routes);

  return (
    <View style={[styles.container, { height }]}>
      <WebView
        ref={webViewRef}
        source={{ html }}
        style={styles.webview}
        onError={() => setGlobeError(true)}
        javaScriptEnabled={true}
        domStorageEnabled={true}
        startInLoadingState={true}
        scalesPageToFit={true}
      />
    </View>
  );
}

function generateGlobeHTML(places: TripPlace[], routes: TripRoute[]): string {
  if (places.length === 0) return '';

  // Calculate center point
  const centerLat = places.reduce((sum, p) => sum + p.coordinates.lat, 0) / places.length;
  const centerLng = places.reduce((sum, p) => sum + p.coordinates.lng, 0) / places.length;

  // Generate markers data
  const markersData = places.map((place, index) => ({
    lat: place.coordinates.lat,
    lng: place.coordinates.lng,
    name: place.name || `Place ${index + 1}`,
    color: '#1976d2',
  }));

  // Generate route polylines
  const routeLines = places
    .map((place, index) => {
      if (index === 0) return null;
      const prevPlace = places[index - 1];
      return {
        from: { lat: prevPlace.coordinates.lat, lng: prevPlace.coordinates.lng },
        to: { lat: place.coordinates.lat, lng: place.coordinates.lng },
      };
    })
    .filter(Boolean);

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
      <script src="https://unpkg.com/three@0.160.0/build/three.min.js"></script>
      <script src="https://unpkg.com/globe.gl@2.29.0/dist/globe.gl.min.js"></script>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        html, body, #globeViz { width: 100%; height: 100%; overflow: hidden; }
        body { background: #0a0e27; }
      </style>
    </head>
    <body>
      <div id="globeViz"></div>
      <script>
        const markers = ${JSON.stringify(markersData)};
        const routes = ${JSON.stringify(routeLines)};
        
        // Initialize Globe
        const globe = Globe()
          .globeImageUrl('https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg')
          .bumpImageUrl('https://unpkg.com/three-globe/example/img/earth-topology.png')
          .backgroundImageUrl('https://unpkg.com/three-globe/example/img/night-sky.png')
          .showAtmosphere(true)
          .atmosphereColor('#3a30ff')
          .atmosphereAltitude(0.15);

        // Add markers
        globe.pointsData(markers)
          .pointColor('color')
          .pointRadius(0.5)
          .pointLabel(d => d.name)
          .pointResolution(2)
          .pointAltitude(0.01);

        // Add arcs (routes) between consecutive places
        if (routes.length > 0) {
          globe.arcsData(routes)
            .arcStartLat(d => d.from.lat)
            .arcStartLng(d => d.from.lng)
            .arcEndLat(d => d.to.lat)
            .arcEndLng(d => d.to.lng)
            .arcColor(() => ['rgba(255,255,255,0.6)', 'rgba(25,118,210,0.8)'])
            .arcDashLength(0.4)
            .arcDashGap(0.2)
            .arcDashAnimateTime(2000)
            .arcStroke(1.5);
        }

        // Set initial camera position
        const avgLat = ${centerLat};
        const avgLng = ${centerLng};
        
        // Calculate zoom level based on spread of points
        const lats = markers.map(m => m.lat);
        const lngs = markers.map(m => m.lng);
        const latRange = Math.max(...lats) - Math.min(...lats);
        const lngRange = Math.max(...lngs) - Math.min(...lngs);
        const maxRange = Math.max(latRange, lngRange);
        const zoomLevel = maxRange > 50 ? 1.5 : maxRange > 20 ? 2 : maxRange > 10 ? 2.5 : 3;

        // Initialize camera
        globe.cameraPosition({
          lat: avgLat,
          lng: avgLng,
          altitude: zoomLevel
        }, 0);

        // Add controls for rotation and zoom
        let isDragging = false;
        let lastMouseX = 0;
        let lastMouseY = 0;
        let rotationSpeed = 0.002;

        const container = document.getElementById('globeViz');
        
        // Mouse/Touch controls
        container.addEventListener('mousedown', (e) => {
          isDragging = true;
          lastMouseX = e.clientX;
          lastMouseY = e.clientY;
        });

        container.addEventListener('mousemove', (e) => {
          if (isDragging) {
            const deltaX = e.clientX - lastMouseX;
            const deltaY = e.clientY - lastMouseY;
            
            const currentPos = globe.cameraPosition();
            const newLat = currentPos.lat - deltaY * rotationSpeed;
            const newLng = currentPos.lng + deltaX * rotationSpeed;
            
            globe.cameraPosition({ lat: newLat, lng: newLng, altitude: currentPos.altitude }, 100);
            
            lastMouseX = e.clientX;
            lastMouseY = e.clientY;
          }
        });

        container.addEventListener('mouseup', () => {
          isDragging = false;
        });

        container.addEventListener('mouseleave', () => {
          isDragging = false;
        });

        // Touch controls
        let lastTouchDistance = 0;
        let lastTouchCenter = { x: 0, y: 0 };

        container.addEventListener('touchstart', (e) => {
          if (e.touches.length === 1) {
            isDragging = true;
            lastMouseX = e.touches[0].clientX;
            lastMouseY = e.touches[0].clientY;
          } else if (e.touches.length === 2) {
            isDragging = false;
            const touch1 = e.touches[0];
            const touch2 = e.touches[1];
            lastTouchDistance = Math.hypot(
              touch2.clientX - touch1.clientX,
              touch2.clientY - touch1.clientY
            );
            lastTouchCenter = {
              x: (touch1.clientX + touch2.clientX) / 2,
              y: (touch1.clientY + touch2.clientY) / 2
            };
          }
        });

        container.addEventListener('touchmove', (e) => {
          e.preventDefault();
          if (e.touches.length === 1 && isDragging) {
            const deltaX = e.touches[0].clientX - lastMouseX;
            const deltaY = e.touches[0].clientY - lastMouseY;
            
            const currentPos = globe.cameraPosition();
            const newLat = currentPos.lat - deltaY * rotationSpeed;
            const newLng = currentPos.lng + deltaX * rotationSpeed;
            
            globe.cameraPosition({ lat: newLat, lng: newLng, altitude: currentPos.altitude }, 100);
            
            lastMouseX = e.touches[0].clientX;
            lastMouseY = e.touches[0].clientY;
          } else if (e.touches.length === 2) {
            const touch1 = e.touches[0];
            const touch2 = e.touches[1];
            const distance = Math.hypot(
              touch2.clientX - touch1.clientX,
              touch2.clientY - touch1.clientY
            );
            
            if (lastTouchDistance > 0) {
              const currentPos = globe.cameraPosition();
              const zoomFactor = lastTouchDistance / distance;
              const newAltitude = currentPos.altitude * zoomFactor;
              const clampedAltitude = Math.max(1, Math.min(5, newAltitude));
              
              globe.cameraPosition({ 
                lat: currentPos.lat, 
                lng: currentPos.lng, 
                altitude: clampedAltitude 
              }, 100);
            }
            
            lastTouchDistance = distance;
          }
        });

        container.addEventListener('touchend', () => {
          isDragging = false;
          lastTouchDistance = 0;
        });

        // Wheel zoom
        container.addEventListener('wheel', (e) => {
          e.preventDefault();
          const currentPos = globe.cameraPosition();
          const zoomFactor = e.deltaY > 0 ? 1.1 : 0.9;
          const newAltitude = currentPos.altitude * zoomFactor;
          const clampedAltitude = Math.max(1, Math.min(5, newAltitude));
          
          globe.cameraPosition({ 
            lat: currentPos.lat, 
            lng: currentPos.lng, 
            altitude: clampedAltitude 
          }, 100);
        });

        // Auto-rotate (optional - can be disabled)
        let autoRotate = true;
        let rotationAngle = 0;
        
        function animate() {
          if (autoRotate && !isDragging) {
            rotationAngle += 0.002;
            const currentPos = globe.cameraPosition();
            globe.cameraPosition({
              lat: currentPos.lat,
              lng: currentPos.lng + 0.1,
              altitude: currentPos.altitude
            }, 0);
          }
          requestAnimationFrame(animate);
        }
        
        // Render
        globe(container);
        animate();

        // Expose init function for updates
        window.initGlobe = function() {
          // Re-initialize if needed
        };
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
    fontSize: 16,
    fontWeight: '500',
  },
  errorSubtext: {
    marginTop: 4,
    fontSize: 12,
  },
});

