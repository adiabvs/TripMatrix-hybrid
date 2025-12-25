import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  Image,
  Alert,
} from 'react-native';
import type { TripParticipant, User } from '@types';
import ApiService from '@services/api/ApiService';
import Icon from 'react-native-vector-icons/MaterialIcons';

interface ParticipantSelectorProps {
  participants: TripParticipant[];
  onParticipantsChange: (participants: TripParticipant[]) => void;
  token: string | null;
}

export default function ParticipantSelector({
  participants,
  onParticipantsChange,
  token,
}: ParticipantSelectorProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<User[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showGuestForm, setShowGuestForm] = useState(false);
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [userMap, setUserMap] = useState<Record<string, User>>({});

  useEffect(() => {
    const fetchUserData = async () => {
      const userIds = participants
        .filter((p) => !p.isGuest && p.uid)
        .map((p) => p.uid!);

      if (userIds.length === 0) return;

      // Fetch user data from Firestore or API
      // For now, we'll use the API search
      const users: User[] = [];
      for (const uid of userIds) {
        try {
          const searchResults = await ApiService.searchUsers(uid);
          if (searchResults.length > 0) {
            users.push(...searchResults);
          }
        } catch (error) {
          console.error(`Failed to fetch user ${uid}:`, error);
        }
      }

      const newUserMap: Record<string, User> = {};
      users.forEach((user) => {
        newUserMap[user.uid] = user;
      });
      setUserMap(newUserMap);
    };

    fetchUserData();
  }, [participants]);

  useEffect(() => {
    const searchTimeout = setTimeout(() => {
      if (searchQuery.trim().length >= 2 && token) {
        performSearch();
      } else {
        setSearchResults([]);
      }
    }, 300);

    return () => clearTimeout(searchTimeout);
  }, [searchQuery, token]);

  const performSearch = async () => {
    if (!token) return;
    setIsSearching(true);
    try {
      const results = await ApiService.searchUsers(searchQuery);
      setSearchResults(results);
    } catch (error) {
      console.error('Search error:', error);
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const addUser = (user: User) => {
    const newParticipant: TripParticipant = {
      uid: user.uid,
      isGuest: false,
    };
    if (!participants.some((p) => p.uid === user.uid)) {
      onParticipantsChange([...participants, newParticipant]);
    }
    setSearchQuery('');
    setSearchResults([]);
  };

  const addGuest = () => {
    if (!guestName.trim()) {
      Alert.alert('Error', 'Please enter a guest name');
      return;
    }
    const newParticipant: TripParticipant = {
      guestName: guestName.trim(),
      guestEmail: guestEmail.trim() || undefined,
      isGuest: true,
    };
    if (!participants.some((p) => p.guestName === guestName.trim())) {
      onParticipantsChange([...participants, newParticipant]);
    }
    setGuestName('');
    setGuestEmail('');
    setShowGuestForm(false);
  };

  const removeParticipant = (index: number) => {
    const newParticipants = [...participants];
    newParticipants.splice(index, 1);
    onParticipantsChange(newParticipants);
  };

  return (
    <View style={styles.container}>
      <Text style={[styles.label, { color: '#fff' }]}>Add People</Text>

      {/* Search for users */}
      <View style={styles.searchContainer}>
        <TextInput
          style={[styles.searchInput, { color: '#fff' }]}
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search for users by name or email..."
          placeholderTextColor="#9e9e9e"
        />
        {isSearching && (
          <View style={styles.loadingIndicator}>
            <Icon name="hourglass-empty" size={16} color="#fff" />
          </View>
        )}
      </View>

      {searchResults.length > 0 && (
        <View style={styles.searchResults}>
          <FlatList
            data={searchResults}
            keyExtractor={(item) => item.uid}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.searchResultItem}
                onPress={() => addUser(item)}
              >
                {item.photoUrl ? (
                  <Image source={{ uri: item.photoUrl }} style={styles.avatar} />
                ) : (
                  <View style={styles.avatarPlaceholder}>
                    <Text style={styles.avatarText}>
                      {item.name.charAt(0).toUpperCase()}
                    </Text>
                  </View>
                )}
                <View style={styles.userInfo}>
                  <Text style={styles.userName}>{item.name}</Text>
                  <Text style={styles.userEmail}>{item.email}</Text>
                </View>
              </TouchableOpacity>
            )}
            style={styles.searchResultsList}
          />
        </View>
      )}

      {/* Add Guest Button */}
      {!showGuestForm && (
        <TouchableOpacity
          style={styles.addGuestButton}
          onPress={() => setShowGuestForm(true)}
        >
          <Icon name="person-add" size={20} color="#9e9e9e" />
          <Text style={styles.addGuestText}>Add Guest</Text>
        </TouchableOpacity>
      )}

      {/* Guest Form */}
      {showGuestForm && (
        <View style={styles.guestForm}>
          <TextInput
            style={[styles.input, { color: '#fff' }]}
            value={guestName}
            onChangeText={setGuestName}
            placeholder="Guest Name *"
            placeholderTextColor="#9e9e9e"
          />
          <TextInput
            style={[styles.input, { color: '#fff' }]}
            value={guestEmail}
            onChangeText={setGuestEmail}
            placeholder="Email (optional)"
            keyboardType="email-address"
            autoCapitalize="none"
            placeholderTextColor="#9e9e9e"
          />
          <View style={styles.guestFormActions}>
            <TouchableOpacity
              style={styles.addButton}
              onPress={addGuest}
            >
              <Text style={styles.addButtonText}>Add Guest</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={() => {
                setShowGuestForm(false);
                setGuestName('');
                setGuestEmail('');
              }}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Participants List */}
      {participants.length > 0 && (
        <View style={styles.participantsList}>
          <Text style={styles.participantsLabel}>Participants:</Text>
          {participants.map((participant, index) => (
            <View key={index} style={styles.participantItem}>
              <View style={styles.participantInfo}>
                <View style={styles.avatarPlaceholder}>
                  <Text style={styles.avatarText}>
                    {participant.isGuest
                      ? participant.guestName?.charAt(0).toUpperCase() || 'G'
                      : 'U'}
                  </Text>
                </View>
                <View style={styles.participantDetails}>
                  <Text style={styles.participantName}>
                    {participant.isGuest
                      ? participant.guestName
                      : participant.uid && userMap[participant.uid]
                      ? userMap[participant.uid].name
                      : participant.uid
                      ? `User ${participant.uid.substring(0, 8)}...`
                      : 'Unknown User'}
                  </Text>
                  {!participant.isGuest &&
                    participant.uid &&
                    userMap[participant.uid] && (
                      <Text style={styles.participantEmail}>
                        {userMap[participant.uid].email}
                      </Text>
                    )}
                  {participant.isGuest && participant.guestEmail && (
                    <Text style={styles.participantEmail}>
                      {participant.guestEmail}
                    </Text>
                  )}
                  {participant.isGuest && (
                    <Text style={styles.guestLabel}>(Guest)</Text>
                  )}
                </View>
              </View>
              <TouchableOpacity
                onPress={() => removeParticipant(index)}
                style={styles.removeButton}
              >
                <Icon name="close" size={20} color="#d32f2f" />
              </TouchableOpacity>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  searchInput: {
    flex: 1,
    backgroundColor: 'transparent',
    borderRadius: 0,
    paddingHorizontal: 0,
    paddingVertical: 10,
    fontSize: 14,
    color: '#fff',
    borderWidth: 0,
    borderBottomWidth: 1,
    borderBottomColor: '#616161', // Light grey bottom border
  },
  loadingIndicator: {
    marginLeft: 8,
  },
  searchResults: {
    maxHeight: 200,
    backgroundColor: '#616161',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#757575',
    marginBottom: 8,
  },
  searchResultsList: {
    maxHeight: 200,
  },
  searchResultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#757575',
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    marginRight: 12,
  },
  avatarPlaceholder: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#e0e0e0',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#757575',
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 14,
    fontWeight: '500',
    color: '#fff',
  },
  userEmail: {
    fontSize: 12,
    color: '#9e9e9e',
  },
  addGuestButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#616161',
    borderRadius: 8,
    marginBottom: 8,
    gap: 8,
  },
  addGuestText: {
    fontSize: 14,
    color: '#9e9e9e',
  },
  guestForm: {
    backgroundColor: 'transparent',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  input: {
    backgroundColor: 'transparent',
    borderRadius: 0,
    paddingHorizontal: 0,
    paddingVertical: 10,
    fontSize: 14,
    color: '#fff',
    marginBottom: 8,
    borderWidth: 0,
    borderBottomWidth: 1,
    borderBottomColor: '#616161', // Light grey bottom border
  },
  guestFormActions: {
    flexDirection: 'row',
    gap: 8,
  },
  addButton: {
    flex: 1,
    backgroundColor: '#1976d2',
    borderRadius: 8,
    padding: 10,
    alignItems: 'center',
  },
  addButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  cancelButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    padding: 10,
    alignItems: 'center',
  },
  cancelButtonText: {
    color: '#9e9e9e',
    fontSize: 14,
  },
  participantsList: {
    marginTop: 8,
  },
  participantsLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 8,
  },
  participantItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    backgroundColor: 'transparent',
    borderRadius: 8,
    marginBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#616161',
  },
  participantInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  participantDetails: {
    flex: 1,
  },
  participantName: {
    fontSize: 14,
    fontWeight: '500',
    color: '#fff',
  },
  participantEmail: {
    fontSize: 12,
    color: '#9e9e9e',
  },
  guestLabel: {
    fontSize: 12,
    color: '#9e9e9e',
    fontStyle: 'italic',
  },
  removeButton: {
    padding: 4,
  },
});


