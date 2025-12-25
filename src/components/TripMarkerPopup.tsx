import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import type { Trip } from '@types';
import { useTheme } from '@theme';
import Icon from 'react-native-vector-icons/MaterialIcons';

interface TripMarkerPopupProps {
  trip: Trip;
  onPress: () => void;
  onClose: () => void;
}

/**
 * TripMarkerPopup - Shows trip info when marker is clicked
 */
export default function TripMarkerPopup({ trip, onPress, onClose }: TripMarkerPopupProps) {
  const { colors } = useTheme();
  const statusColor = trip.status === 'completed' ? '#4caf50' : '#ffc107';

  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.closeButton} onPress={onClose}>
        <Icon name="close" size={18} color="#fff" />
      </TouchableOpacity>
      
      <TouchableOpacity onPress={onPress} activeOpacity={0.8}>
        {trip.coverImage ? (
          <Image source={{ uri: trip.coverImage }} style={styles.image} />
        ) : (
          <View style={[styles.image, styles.placeholderImage, { backgroundColor: '#616161' }]}>
            <Icon name="map" size={28} color="#fff" />
          </View>
        )}
        
        <View style={styles.content}>
          <View style={styles.header}>
            <Text style={styles.title} numberOfLines={1}>
              {trip.title}
            </Text>
            <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
          </View>
        </View>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: 180,
    borderRadius: 0,
    overflow: 'hidden',
    borderWidth: 0,
    elevation: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    backgroundColor: '#424242', // Dark grey to match modal
  },
  closeButton: {
    position: 'absolute',
    top: 6,
    right: 6,
    zIndex: 10,
    width: 24,
    height: 24,
    borderRadius: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  image: {
    width: '100%',
    height: 100,
    resizeMode: 'cover',
  },
  placeholderImage: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    padding: 10,
    backgroundColor: '#424242',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: '#fff',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});

