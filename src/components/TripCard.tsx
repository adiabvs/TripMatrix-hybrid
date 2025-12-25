import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { format } from 'date-fns';
import type { Trip } from '@types';
import { useTheme } from '@theme';
import Icon from 'react-native-vector-icons/MaterialIcons';

interface TripCardProps {
  trip: Trip;
  onPress: () => void;
}

/**
 * TripCard Component - Polarsteps-inspired clean card design
 */
export default function TripCard({ trip, onPress }: TripCardProps) {
  const { colors } = useTheme();
  const startDate = trip.startTime ? new Date(trip.startTime) : new Date();
  const isValidDate = !isNaN(startDate.getTime());
  const endDate = trip.endTime ? new Date(trip.endTime) : null;
  const isValidEndDate = endDate ? !isNaN(endDate.getTime()) : false;

  return (
    <TouchableOpacity 
      style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]} 
      onPress={onPress} 
      activeOpacity={0.8}
    >
      {/* Cover Image - Polarsteps style */}
      <View style={styles.imageContainer}>
        {trip.coverImage ? (
          <Image source={{ uri: trip.coverImage }} style={styles.coverImage} />
        ) : (
          <View style={[styles.coverImage, styles.placeholderImage, { backgroundColor: colors.primary + '20' }]}>
            <Icon name="map" size={48} color={colors.primary} />
          </View>
        )}
        {/* Gradient overlay for text readability */}
        <View style={styles.imageOverlay} />
      </View>
      
      {/* Content */}
      <View style={styles.content}>
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>
          {trip.title}
        </Text>
        
        <View style={styles.metaRow}>
          <View style={styles.metaItem}>
            <Icon name="calendar-today" size={14} color={colors.textSecondary} />
            <Text style={[styles.metaText, { color: colors.textSecondary }]}>
              {isValidDate ? format(startDate, 'MMM yyyy') : 'TBD'}
              {isValidEndDate && ` - ${format(endDate, 'MMM yyyy')}`}
            </Text>
          </View>
          {trip.totalDistance && (
            <View style={styles.metaItem}>
              <Icon name="straighten" size={14} color={colors.textSecondary} />
              <Text style={[styles.metaText, { color: colors.textSecondary }]}>
                {(trip.totalDistance / 1000).toFixed(0)} km
              </Text>
            </View>
          )}
        </View>
        
        {trip.description && (
          <Text style={[styles.description, { color: colors.textSecondary }]} numberOfLines={2}>
            {trip.description}
          </Text>
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    marginBottom: 20,
    overflow: 'hidden',
    borderWidth: 1,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  imageContainer: {
    position: 'relative',
    width: '100%',
    height: 220,
  },
  coverImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  placeholderImage: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  imageOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 60,
    backgroundColor: 'rgba(0, 0, 0, 0.1)',
  },
  content: {
    padding: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 8,
    lineHeight: 26,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 8,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 13,
    fontWeight: '400',
  },
  description: {
    fontSize: 14,
    lineHeight: 20,
    marginTop: 4,
  },
});

