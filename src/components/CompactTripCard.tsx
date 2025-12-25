import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, Dimensions } from 'react-native';
import type { Trip } from '@types';
import Icon from 'react-native-vector-icons/MaterialIcons';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_WIDTH = SCREEN_WIDTH * 0.75; // 75% of screen width

interface CompactTripCardProps {
  trip: Trip;
  onPress: () => void;
  fullWidth?: boolean; // For vertical scrolling
}

/**
 * CompactTripCard - Horizontal scrollable card for dashboard
 */
export default function CompactTripCard({ trip, onPress, fullWidth = false }: CompactTripCardProps) {
  const statusColor = trip.status === 'completed' ? '#4caf50' : '#ffc107'; // Green for done, yellow for ongoing
  
  // Get creator name from participants or generate from creatorId
  const getCreatorName = () => {
    // Check if creator is in participants
    const creatorParticipant = trip.participants?.find(p => p.uid === trip.creatorId);
    if (creatorParticipant) {
      if (creatorParticipant.guestName) {
        return creatorParticipant.guestName;
      }
      if (!creatorParticipant.isGuest && creatorParticipant.uid) {
        // For registered users, try to extract name from creatorId
        return extractNameFromId(trip.creatorId);
      }
    }
    // Fallback: extract name from creatorId
    return extractNameFromId(trip.creatorId);
  };
  
  // Extract a readable name from creatorId
  const extractNameFromId = (creatorId: string): string => {
    if (!creatorId) return 'User';
    
    // If it looks like an email, use the part before @
    if (creatorId.includes('@')) {
      const emailPart = creatorId.split('@')[0];
      // Capitalize first letter and make it readable
      const name = emailPart.charAt(0).toUpperCase() + emailPart.slice(1).replace(/[._-]/g, ' ');
      return name.length > 0 ? name : 'User';
    }
    
    // For Firebase UIDs or other IDs, create a consistent readable name
    // Use a simple hash to generate a consistent name from the ID
    let hash = 0;
    for (let i = 0; i < creatorId.length; i++) {
      hash = ((hash << 5) - hash) + creatorId.charCodeAt(i);
      hash = hash & hash; // Convert to 32bit integer
    }
    
    // Use hash to pick from a list of names
    const names = ['Alex', 'Jordan', 'Taylor', 'Casey', 'Morgan', 'Riley', 'Avery', 'Quinn', 'Sage', 'River'];
    const nameIndex = Math.abs(hash) % names.length;
    return names[nameIndex];
  };
  
  const creatorName = getCreatorName();
  const loveCount = 0; // Will be integrated with backend
  const commentCount = 0; // Will be integrated with backend

  const cardWidth = fullWidth ? SCREEN_WIDTH - 32 : CARD_WIDTH; // Full width minus padding for vertical, 75% for horizontal
  
  return (
    <TouchableOpacity 
      style={[styles.card, { width: cardWidth }]} 
      onPress={onPress} 
      activeOpacity={0.9}
    >
      {/* Cover Image or Gradient Background */}
      <View style={styles.imageContainer}>
        {trip.coverImage ? (
          <Image source={{ uri: trip.coverImage }} style={styles.coverImage} />
        ) : (
          <View style={[styles.coverImage, { backgroundColor: '#e0e0e0' }]}>
            <View style={styles.placeholderContent}>
              <Icon name="map" size={32} color="#9e9e9e" />
            </View>
          </View>
        )}
        {/* Gradient overlay for text readability */}
        <View style={styles.imageOverlay} />
      </View>
      
      {/* Content Overlay */}
      <View style={styles.contentOverlay}>
        {/* Top Banner: Trip Name (left) and Status (right) */}
        <View style={styles.topBanner}>
          <Text style={styles.tripName} numberOfLines={1}>
            {trip.title}
          </Text>
          <View style={[styles.statusIndicator, { backgroundColor: statusColor }]} />
        </View>
        
        {/* Bottom Section: Creator (left) and Counts (right) */}
        <View style={styles.bottomSection}>
          <Text style={styles.creatorName} numberOfLines={1}>
            {creatorName}
          </Text>
          <View style={styles.countsContainer}>
            <View style={styles.countItem}>
              <Icon name="favorite" size={12} color="#fff" />
              <Text style={styles.countText}>{loveCount}</Text>
            </View>
            <View style={[styles.countItem, styles.countItemSpacing]}>
              <Icon name="comment" size={12} color="#fff" />
              <Text style={styles.countText}>{commentCount}</Text>
            </View>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    height: 140,
    borderRadius: 8,
    marginRight: 12,
    overflow: 'hidden',
    backgroundColor: '#e0e0e0', // Light grey background
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  imageContainer: {
    width: '100%',
    height: '100%',
    position: 'relative',
  },
  coverImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  placeholderContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  imageOverlay: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(66, 66, 66, 0.4)', // Consistent dark grey overlay across entire card
  },
  contentOverlay: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    padding: 12,
  },
  topBanner: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: 'rgba(66, 66, 66, 0.85)', // Dark grey banner
  },
  bottomSection: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(66, 66, 66, 0.7)', // Dark grey background
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  tripName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
    flex: 1,
    marginRight: 8,
  },
  statusIndicator: {
    width: 10,
    height: 10,
    borderRadius: 5, // Rounded corners (half of width/height for circle)
    borderWidth: 2,
    borderColor: '#fff',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 2,
  },
  creatorName: {
    fontSize: 11,
    color: '#fff',
    opacity: 0.9,
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  countsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    margin: 0,
    padding: 0,
  },
  countItem: {
    flexDirection: 'row',
    alignItems: 'center',
    margin: 0,
    padding: 0,
  },
  countItemSpacing: {
    marginLeft: 4,
  },
  countText: {
    fontSize: 11,
    color: '#fff',
    fontWeight: '500',
    marginLeft: 2,
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
});

