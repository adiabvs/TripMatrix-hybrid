import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  Switch,
  Image,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import type { RouteProp as NavigationRouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@navigation/AppNavigator';
import type { Trip, PhotoSharingPrivacy, ExpenseVisibility } from '@types';
import { useAuth } from '@contexts/AuthContext';
import ApiService from '@services/api/ApiService';
import ParticipantSelector from '@components/ParticipantSelector';
import LoadingSpinner from '@components/LoadingSpinner';
import { launchImageLibrary, ImagePickerResponse } from 'react-native-image-picker';
import Icon from 'react-native-vector-icons/MaterialIcons';

type TripSettingsRouteProp = NavigationRouteProp<RootStackParamList, 'TripSettings'>;
type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function TripSettingsScreen() {
  const route = useRoute<TripSettingsRouteProp>();
  const navigation = useNavigation<NavigationProp>();
  const { tripId } = route.params;
  const { user, getIdToken } = useAuth();

  const [trip, setTrip] = useState<Trip | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [settings, setSettings] = useState({
    isPublic: false,
    defaultPhotoSharing: 'members' as PhotoSharingPrivacy,
    expenseVisibility: 'members' as ExpenseVisibility,
  });
  const [coverImage, setCoverImage] = useState<string | null>(null);
  const [uploadingCover, setUploadingCover] = useState(false);

  useEffect(() => {
    loadTripData();
    getIdToken().then(setToken).catch(console.error);
  }, [tripId]);

  const loadTripData = async () => {
    try {
      const tripData = await ApiService.getTrip(tripId);
      setTrip(tripData);
      setSettings({
        isPublic: tripData.isPublic || false,
        defaultPhotoSharing: tripData.defaultPhotoSharing || 'members',
        expenseVisibility: tripData.expenseVisibility || 'members',
      });
      setCoverImage(tripData.coverImage || null);
    } catch (error) {
      console.error('Failed to load trip data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCoverImageChange = async () => {
    launchImageLibrary(
      {
        mediaType: 'photo',
        quality: 0.8,
      },
      async (response: ImagePickerResponse) => {
        if (response.didCancel || !response.assets || !response.assets[0] || !token) return;

        setUploadingCover(true);
        try {
          const result = await ApiService.uploadImage(response.assets[0].uri!, true);
          setCoverImage(result.url);
        } catch (error) {
          console.error('Failed to upload cover image:', error);
          Alert.alert('Error', 'Failed to upload cover image');
        } finally {
          setUploadingCover(false);
        }
      }
    );
  };

  const handleSave = async () => {
    if (!trip || !token) return;

    setSaving(true);
    try {
      await ApiService.updateTrip(tripId, {
        isPublic: settings.isPublic,
        defaultPhotoSharing: settings.defaultPhotoSharing,
        expenseVisibility: settings.expenseVisibility,
        coverImage: coverImage || undefined,
      });
      Alert.alert('Success', 'Settings saved successfully!');
      navigation.goBack();
    } catch (error) {
      console.error('Failed to save settings:', error);
      Alert.alert('Error', 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const handleParticipantsChange = async (participants: any[]) => {
    if (!token) return;
    try {
      const participantIds = participants
        .filter((p) => !p.isGuest && p.uid)
        .map((p) => p.uid);
      await ApiService.addParticipants(tripId, participantIds);
      await loadTripData();
    } catch (error) {
      console.error('Failed to update participants:', error);
      Alert.alert('Error', 'Failed to update participants');
    }
  };

  if (loading) {
    return <LoadingSpinner />;
  }

  if (!trip) {
    return null;
  }

  const isCreator = user?.uid === trip.creatorId;
  if (!isCreator) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>You don't have permission to access trip settings</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Icon name="arrow-back" size={20} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Trip Settings</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Cover Image</Text>
        {coverImage ? (
          <View style={styles.coverImageContainer}>
            <Image source={{ uri: coverImage }} style={styles.coverImage} />
            <TouchableOpacity
              style={styles.removeCoverButton}
              onPress={() => setCoverImage(null)}
            >
              <Icon name="close" size={20} color="#fff" />
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.coverImagePlaceholder}>
            <Text style={styles.coverImagePlaceholderText}>No cover image</Text>
          </View>
        )}
        <TouchableOpacity
          style={styles.uploadButton}
          onPress={handleCoverImageChange}
          disabled={uploadingCover}
        >
          <Icon name="add-photo-alternate" size={20} color="#1976d2" />
          <Text style={styles.uploadButtonText}>
            {uploadingCover ? 'Uploading...' : coverImage ? 'Change Cover Image' : 'Upload Cover Image'}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Privacy Settings</Text>
        <View style={styles.settingRow}>
          <View style={styles.settingInfo}>
            <Text style={styles.settingLabel}>Make Trip Public</Text>
            <Text style={styles.settingDescription}>
              {settings.isPublic
                ? 'Anyone can view this trip'
                : 'Only trip members can view this trip'}
            </Text>
          </View>
          <Switch
            value={settings.isPublic}
            onValueChange={(value) => setSettings({ ...settings, isPublic: value })}
          />
        </View>

        <View style={styles.settingGroup}>
          <Text style={styles.settingLabel}>Default Photo Sharing</Text>
          <Text style={styles.settingDescription}>
            Who can see photos by default when you add them to steps
          </Text>
          {(['everyone', 'members', 'creator'] as PhotoSharingPrivacy[]).map((option) => (
            <TouchableOpacity
              key={option}
              style={styles.radioOption}
              onPress={() => setSettings({ ...settings, defaultPhotoSharing: option })}
            >
              <View style={styles.radio}>
                {settings.defaultPhotoSharing === option && <View style={styles.radioSelected} />}
              </View>
              <Text style={styles.radioLabel}>
                {option === 'everyone'
                  ? 'Everyone (public)'
                  : option === 'members'
                  ? 'Only Trip Members'
                  : 'Only Creator (You)'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.settingGroup}>
          <Text style={styles.settingLabel}>Expense Visibility</Text>
          <Text style={styles.settingDescription}>Who can view expenses for this trip</Text>
          {(['everyone', 'members', 'creator'] as ExpenseVisibility[]).map((option) => (
            <TouchableOpacity
              key={option}
              style={styles.radioOption}
              onPress={() => setSettings({ ...settings, expenseVisibility: option })}
            >
              <View style={styles.radio}>
                {settings.expenseVisibility === option && <View style={styles.radioSelected} />}
              </View>
              <Text style={styles.radioLabel}>
                {option === 'everyone'
                  ? 'Everyone (public)'
                  : option === 'members'
                  ? 'Only Trip Members'
                  : 'Only Creator (You)'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Participants</Text>
        {token && (
          <ParticipantSelector
            participants={trip.participants || []}
            onParticipantsChange={handleParticipantsChange}
            token={token}
          />
        )}
      </View>

      <View style={styles.actions}>
        <TouchableOpacity
          style={[styles.button, styles.saveButton]}
          onPress={handleSave}
          disabled={saving}
        >
          <Text style={styles.saveButtonText}>
            {saving ? 'Saving...' : 'Save Settings'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.button, styles.cancelButton]}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.cancelButtonText}>Cancel</Text>
        </TouchableOpacity>
      </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#424242',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
    backgroundColor: '#424242',
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  headerTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#bdbdbd',
    marginBottom: 16,
  },
  coverImageContainer: {
    position: 'relative',
    marginBottom: 12,
  },
  coverImage: {
    width: '100%',
    height: 200,
    borderRadius: 8,
  },
  removeCoverButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    borderRadius: 16,
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  coverImagePlaceholder: {
    width: '100%',
    height: 200,
    backgroundColor: '#616161',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  coverImagePlaceholderText: {
    color: '#9e9e9e',
    fontSize: 14,
  },
  uploadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    backgroundColor: '#616161',
    borderRadius: 8,
    gap: 8,
  },
  uploadButtonText: {
    color: '#1976d2',
    fontSize: 14,
    fontWeight: '600',
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  settingInfo: {
    flex: 1,
    marginRight: 16,
  },
  settingLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#bdbdbd',
    marginBottom: 4,
  },
  settingDescription: {
    fontSize: 12,
    color: '#9e9e9e',
  },
  settingGroup: {
    marginBottom: 24,
  },
  radioOption: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#1976d2',
    marginRight: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioSelected: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#1976d2',
  },
  radioLabel: {
    fontSize: 14,
    color: '#fff',
  },
  actions: {
    gap: 12,
    marginTop: 8,
  },
  button: {
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  saveButton: {
    backgroundColor: '#1976d2',
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  cancelButton: {
    backgroundColor: '#616161',
    borderWidth: 1,
    borderColor: '#616161',
  },
  cancelButtonText: {
    color: '#fff',
    fontSize: 14,
  },
  errorText: {
    fontSize: 16,
    color: '#f44336',
    textAlign: 'center',
    marginTop: 40,
  },
});



