import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  Image,
  Switch,
  Platform,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@navigation/AppNavigator';
import { useAuth } from '@contexts/AuthContext';
import { useTheme } from '@theme';
import ApiService from '@services/api/ApiService';
import ParticipantSelector from '@components/ParticipantSelector';
import { launchImageLibrary, ImagePickerResponse } from 'react-native-image-picker';
import Icon from 'react-native-vector-icons/MaterialIcons';
import type { TripParticipant, TripStatus } from '@types';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

/**
 * NewTripScreen - Create a new trip with all options
 */
export default function NewTripScreen() {
  const navigation = useNavigation<NavigationProp>();
  const { user, getIdToken } = useAuth();
  const { colors } = useTheme();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [coverImage, setCoverImage] = useState<string | null>(null);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [startDate, setStartDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [status, setStatus] = useState<TripStatus>('in_progress');
  const [isPublic, setIsPublic] = useState(false);
  const [participants, setParticipants] = useState<TripParticipant[]>([]);
  const [loading, setLoading] = useState(false);
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      Alert.alert(
        'Sign In Required',
        'You need to sign in to create a trip.',
        [
          { text: 'Cancel', onPress: () => navigation.goBack() },
          { text: 'Sign In', onPress: () => navigation.navigate('Auth') },
        ]
      );
    } else {
      // Initialize with current user as participant
      setParticipants([{ uid: user.uid, isGuest: false }]);
      // Get auth token for ParticipantSelector
      getIdToken().then(setToken).catch(() => {});
    }
  }, [user, navigation, getIdToken]);

  const handleCoverImagePicker = () => {
    launchImageLibrary(
      {
        mediaType: 'photo',
        quality: 0.8,
      },
      async (response: ImagePickerResponse) => {
        if (response.didCancel || !response.assets || !response.assets[0]) return;

        setUploadingCover(true);
        try {
          const isOnline = await ApiService.isOnline();
          const result = await ApiService.uploadImage(response.assets[0].uri!, true);
          setCoverImage(result.url);
          
          if (!isOnline) {
            console.log('Cover image stored locally, will sync when online');
          }
        } catch (error: any) {
          console.error('Failed to upload cover image:', error);
          // Still set the local image URI for offline use
          if (response.assets[0].uri) {
            setCoverImage(response.assets[0].uri);
          }
        } finally {
          setUploadingCover(false);
        }
      }
    );
  };

  const removeCoverImage = () => {
    setCoverImage(null);
  };

  const formatDateTime = (date: Date) => {
    const options: Intl.DateTimeFormatOptions = {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    };
    return date.toLocaleDateString('en-US', options);
  };

  const handleDateChange = (event: any, selectedDate?: Date) => {
    if (Platform.OS === 'android') {
      setShowDatePicker(false);
    }
    if (selectedDate) {
      setStartDate(selectedDate);
    }
  };

  const showDatePickerModal = () => {
    if (Platform.OS === 'ios') {
      setShowDatePicker(true);
    } else {
      // For Android, we'll use a simple approach
      Alert.alert(
        'Select Date & Time',
        'Date picker will be implemented',
        [
          { text: 'Use Current Time', onPress: () => setStartDate(new Date()) },
          { text: 'Cancel', style: 'cancel' },
        ]
      );
    }
  };

  const handleCreate = async () => {
    if (!title.trim()) {
      Alert.alert('Error', 'Please enter a trip title');
      return;
    }

    if (!user) {
      Alert.alert('Error', 'You must be signed in to create a trip');
      return;
    }

    // Ensure creator is in participants
    const finalParticipants = participants.length > 0 
      ? participants 
      : [{ uid: user.uid, isGuest: false }];
    
    // Make sure creator is included
    if (!finalParticipants.some(p => p.uid === user.uid && !p.isGuest)) {
      finalParticipants.unshift({ uid: user.uid, isGuest: false });
    }

    try {
      setLoading(true);
      const isOnline = await ApiService.isOnline();
      const newTrip = await ApiService.createTrip({
        title: title.trim(),
        description: description.trim() || undefined,
        creatorId: user.uid,
        participants: finalParticipants,
        isPublic: isPublic,
        status: status,
        startTime: startDate,
        coverImage: coverImage || undefined,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      navigation.goBack();
      
      if (!isOnline) {
        Alert.alert(
          'Trip Created (Offline)',
          'Your trip has been saved locally and will sync when you go online.',
          [{ text: 'OK' }]
        );
      }
      
      navigation.navigate('TripDetail', { tripId: newTrip.tripId });
    } catch (error: any) {
      console.error('Failed to create trip:', error);
      if (error.message?.includes('queued for sync')) {
        Alert.alert(
          'Trip Created (Offline)',
          'Your trip has been saved locally and will sync when you go online.',
          [{ text: 'OK' }]
        );
        navigation.goBack();
      } else {
        Alert.alert('Error', error.message || 'Failed to create trip. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.form}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Icon name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: '#fff' }]}>New Trip</Text>
          <View style={{ width: 40 }} />
        </View>

        {/* Cover Image Section */}
        <View style={styles.inputGroup}>
          <Text style={[styles.label, { color: '#fff' }]}>Cover Image (Optional)</Text>
          {coverImage ? (
            <View style={styles.coverImageContainer}>
              <Image source={{ uri: coverImage }} style={styles.coverImage} />
              <TouchableOpacity
                style={styles.removeImageButton}
                onPress={removeCoverImage}
              >
                <Icon name="close" size={20} color="#fff" />
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              style={[styles.imagePickerButton, { borderColor: '#616161', backgroundColor: 'transparent' }]}
              onPress={handleCoverImagePicker}
              disabled={uploadingCover}
            >
              {uploadingCover ? (
                <Icon name="hourglass-empty" size={24} color="#fff" />
              ) : (
                <Icon name="add-photo-alternate" size={24} color="#fff" />
              )}
              <Text style={[styles.imagePickerText, { color: '#9e9e9e' }]}>
                {uploadingCover ? 'Uploading...' : 'Add Cover Image'}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Trip Title */}
        <View style={styles.inputGroup}>
          <Text style={[styles.label, { color: '#fff' }]}>Trip Title *</Text>
          <TextInput
            style={[styles.input, { color: '#fff' }]}
            value={title}
            onChangeText={setTitle}
            placeholder="Enter trip title"
            placeholderTextColor="#9e9e9e"
          />
        </View>

        {/* Description */}
        <View style={styles.inputGroup}>
          <Text style={[styles.label, { color: '#fff' }]}>Description</Text>
          <TextInput
            style={[styles.input, styles.textArea, { color: '#fff' }]}
            value={description}
            onChangeText={setDescription}
            placeholder="Enter trip description (optional)"
            placeholderTextColor="#9e9e9e"
            multiline
            numberOfLines={4}
            textAlignVertical="top"
          />
        </View>

        {/* Start Date/Time */}
        <View style={styles.inputGroup}>
          <Text style={[styles.label, { color: '#fff' }]}>Start Date & Time</Text>
          <TouchableOpacity
            style={[styles.datePickerButton, { backgroundColor: 'transparent', borderBottomColor: '#616161' }]}
            onPress={showDatePickerModal}
          >
            <Icon name="calendar-today" size={20} color="#fff" />
            <Text style={[styles.dateText, { color: '#fff' }]}>
              {formatDateTime(startDate)}
            </Text>
            <Icon name="chevron-right" size={20} color="#9e9e9e" />
          </TouchableOpacity>
        </View>

        {/* Status */}
        <View style={styles.inputGroup}>
          <Text style={[styles.label, { color: '#fff' }]}>Status</Text>
          <View style={styles.statusContainer}>
            <TouchableOpacity
              style={[
                styles.statusButton,
                { 
                  backgroundColor: status === 'in_progress' ? colors.primary : 'transparent',
                  borderColor: '#616161',
                }
              ]}
              onPress={() => setStatus('in_progress')}
            >
              <Icon 
                name="play-circle-outline" 
                size={20} 
                color={status === 'in_progress' ? '#fff' : '#fff'} 
              />
              <Text style={[
                styles.statusButtonText,
                { color: '#fff' }
              ]}>
                Active
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.statusButton,
                { 
                  backgroundColor: status === 'completed' ? colors.primary : 'transparent',
                  borderColor: '#616161',
                }
              ]}
              onPress={() => setStatus('completed')}
            >
              <Icon 
                name="check-circle-outline" 
                size={20} 
                color={status === 'completed' ? '#fff' : '#fff'} 
              />
              <Text style={[
                styles.statusButtonText,
                { color: '#fff' }
              ]}>
                Completed
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Public/Private Toggle */}
        <View style={[styles.inputGroup, styles.toggleContainer]}>
          <View style={styles.toggleLabelContainer}>
            <Icon name="public" size={20} color="#fff" />
            <View style={styles.toggleTextContainer}>
              <Text style={[styles.label, { color: '#fff', marginBottom: 0 }]}>Public Trip</Text>
              <Text style={[styles.toggleDescription, { color: '#9e9e9e' }]}>
                Allow others to discover and view this trip
              </Text>
            </View>
          </View>
          <Switch
            value={isPublic}
            onValueChange={setIsPublic}
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor="#fff"
          />
        </View>

        {/* Participants */}
        {token && (
          <View style={styles.inputGroup}>
            <ParticipantSelector
              participants={participants}
              onParticipantsChange={setParticipants}
              token={token}
            />
          </View>
        )}

        {/* Create Button */}
        <TouchableOpacity
          style={[
            styles.createButton,
            { backgroundColor: colors.primary },
            loading && styles.createButtonDisabled
          ]}
          onPress={handleCreate}
          disabled={loading}
        >
          <Icon name="check" size={24} color="#fff" />
          <Text style={styles.createButtonText}>
            {loading ? 'Creating...' : 'Create Trip'}
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  form: {
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
    paddingTop: 8,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  inputGroup: {
    marginBottom: 24,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  input: {
    borderRadius: 0,
    paddingHorizontal: 0,
    paddingVertical: 12,
    fontSize: 14,
    borderWidth: 0,
    borderBottomWidth: 1,
    borderBottomColor: '#616161', // Light grey bottom border
  },
  textArea: {
    minHeight: 100,
    paddingTop: 12,
  },
  coverImageContainer: {
    position: 'relative',
    borderRadius: 8,
    overflow: 'hidden',
    marginTop: 8,
  },
  coverImage: {
    width: '100%',
    height: 200,
    resizeMode: 'cover',
  },
  removeImageButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    borderRadius: 20,
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  imagePickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderStyle: 'dashed',
    gap: 8,
    marginTop: 8,
  },
  imagePickerText: {
    fontSize: 16,
  },
  datePickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 0,
    paddingVertical: 12,
    borderRadius: 0,
    borderWidth: 0,
    borderBottomWidth: 1,
    gap: 12,
    marginTop: 8,
  },
  dateText: {
    flex: 1,
    fontSize: 14,
  },
  statusContainer: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  statusButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    gap: 8,
  },
  statusButtonText: {
    fontSize: 14,
    fontWeight: '500',
  },
  toggleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  toggleLabelContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginRight: 16,
  },
  toggleTextContainer: {
    flex: 1,
  },
  toggleDescription: {
    fontSize: 12,
    marginTop: 4,
  },
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 8,
    gap: 8,
    marginTop: 8,
  },
  createButtonDisabled: {
    opacity: 0.6,
  },
  createButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
