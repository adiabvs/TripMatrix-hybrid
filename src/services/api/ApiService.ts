import NetInfo from '@react-native-community/netinfo';
import type {
  Trip,
  TripPlace,
  TripExpense,
  TripRoute,
  ApiResponse,
  User,
  RewriteRequest,
  RewriteResponse,
  ExpenseSummary,
} from '@types';
import OfflineQueue from '../storage/OfflineQueue';
import StorageService from '../storage/StorageService';
import API_URL from '../../config/api';

/**
 * API Service - Handles all API calls with offline support
 * Automatically queues requests when offline and syncs when online
 */
class ApiService {
  private baseUrl: string;
  private token: string | null = null;

  constructor() {
    // Get API URL from config file
    this.baseUrl = API_URL;
  }

  /**
   * Set authentication token
   */
  setToken(token: string | null): void {
    this.token = token;
  }

  /**
   * Check if device is online
   */
  async isOnline(): Promise<boolean> {
    try {
      const state = await NetInfo.fetch();
      return state.isConnected ?? false;
    } catch {
      return false;
    }
  }

  /**
   * Make an API request with offline support
   */
  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const isOnline = await this.isOnline();

    if (!isOnline) {
      // Queue the request for later sync
      const method = options.method || 'GET';
      let body = null;
      try {
        body = options.body ? JSON.parse(options.body as string) : null;
      } catch {
        // Body might not be JSON
      }

      if (method !== 'GET') {
        // Queue non-GET requests
        await this.queueRequest(endpoint, method, body);
      }

      // Try to get from local storage for GET requests
      if (method === 'GET' || !method) {
        try {
          return await this.getFromLocalStorage<T>(endpoint);
        } catch {
          // No cached data available, return empty array/object based on endpoint
          if (endpoint.includes('/list') || endpoint.includes('/trip/') || endpoint.includes('/trips')) {
            return [] as T;
          }
          // For single trip requests, return empty object or let it fail gracefully
          if (endpoint.includes('/trips/') && !endpoint.includes('/list')) {
            return {} as T;
          }
          throw new Error('No cached data available and device is offline');
        }
      }

      // For non-GET requests, return a placeholder or throw
      throw new Error('Request queued for sync when online');
    }

    // Make the actual API request
    return this.makeRequest<T>(endpoint, options);
  }

  /**
   * Make actual HTTP request (public for sync service)
   */
  async makeRequest<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as HeadersInit),
    };

    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      ...options,
      headers,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(error.error || `HTTP ${response.status}`);
    }

    const result: ApiResponse<T> = await response.json();
    if (!result.success || !result.data === undefined) {
      throw new Error(result.error || 'API request failed');
    }

    // Cache successful GET requests
    if ((options.method === 'GET' || !options.method) && result.data) {
      await this.saveToLocalStorage(endpoint, result.data);
    }

    return result.data as T;
  }

  /**
   * Queue a request for offline sync
   */
  private async queueRequest(
    endpoint: string,
    method: string,
    body: any
  ): Promise<void> {
    // Determine entity type from endpoint
    let entity: 'TRIP' | 'PLACE' | 'EXPENSE' | 'ROUTE' = 'TRIP';
    let entityId = '';
    let type: 'CREATE' | 'UPDATE' | 'DELETE' = 'CREATE';

    if (endpoint.includes('/trips')) {
      entity = 'TRIP';
      entityId = body?.tripId || '';
    } else if (endpoint.includes('/places')) {
      entity = 'PLACE';
      entityId = body?.placeId || '';
    } else if (endpoint.includes('/expenses')) {
      entity = 'EXPENSE';
      entityId = body?.expenseId || '';
    } else if (endpoint.includes('/routes')) {
      entity = 'ROUTE';
      entityId = body?.routeId || '';
    }

    if (method === 'DELETE') {
      type = 'DELETE';
    } else if (method === 'PATCH' || method === 'PUT') {
      type = 'UPDATE';
    }

    await OfflineQueue.addAction({
      type,
      entity,
      entityId,
      data: { endpoint, method, body },
    });
  }

  /**
   * Get data from local storage
   */
  private async getFromLocalStorage<T>(endpoint: string): Promise<T> {
    const cacheKey = `cache:${endpoint}`;
    const cached = await StorageService.get<T>(cacheKey);
    if (cached) {
      return cached;
    }
    throw new Error('No cached data available and device is offline');
  }

  /**
   * Save data to local storage
   */
  private async saveToLocalStorage<T>(endpoint: string, data: T): Promise<void> {
    const cacheKey = `cache:${endpoint}`;
    await StorageService.set(cacheKey, data);
  }

  // Trip APIs
  async createTrip(tripData: Partial<Trip>): Promise<Trip> {
    const isOnline = await this.isOnline();
    
    // Generate a temporary ID for offline trips
    const tempTripId = `temp-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    
    // Create the trip object
    const newTrip: Trip = {
      tripId: tempTripId,
      creatorId: tripData.creatorId || '',
      title: tripData.title || '',
      description: tripData.description,
      participants: tripData.participants || [],
      isPublic: tripData.isPublic || false,
      status: (tripData.status as any) || 'in_progress',
      startTime: tripData.startTime || new Date(),
      endTime: tripData.endTime,
      coverImage: tripData.coverImage,
      totalExpense: tripData.totalExpense,
      totalDistance: tripData.totalDistance,
      defaultPhotoSharing: tripData.defaultPhotoSharing,
      expenseVisibility: tripData.expenseVisibility,
      createdAt: tripData.createdAt || new Date(),
      updatedAt: tripData.updatedAt || new Date(),
    };

    if (!isOnline) {
      // Store locally immediately
      await this.saveLocalTrip(newTrip);
      
      // Queue for sync
      await this.queueRequest('/api/trips', 'POST', newTrip);
      
      console.log('Trip created offline, stored locally:', tempTripId);
      return newTrip;
    }

    // Online: make API request
    try {
      const createdTrip = await this.request<Trip>('/api/trips', {
        method: 'POST',
        body: JSON.stringify(tripData),
      });
      
      // Remove local version if it exists and replace with server version
      await this.removeLocalTrip(tempTripId);
      await this.saveLocalTrip(createdTrip);
      
      return createdTrip;
    } catch (error) {
      // If API fails but we're online, still save locally
      await this.saveLocalTrip(newTrip);
      await this.queueRequest('/api/trips', 'POST', newTrip);
      return newTrip;
    }
  }

  /**
   * Save trip to local storage
   */
  private async saveLocalTrip(trip: Trip): Promise<void> {
    const localTripsKey = 'local_trips';
    const localTrips = await StorageService.get<Trip[]>(localTripsKey) || [];
    
    // Remove if already exists (update case)
    const filtered = localTrips.filter(t => t.tripId !== trip.tripId);
    filtered.push(trip);
    
    await StorageService.set(localTripsKey, filtered);
    
    // Also cache individual trip
    await this.saveToLocalStorage(`/api/trips/${trip.tripId}`, trip);
  }

  /**
   * Remove trip from local storage
   */
  private async removeLocalTrip(tripId: string): Promise<void> {
    const localTripsKey = 'local_trips';
    const localTrips = await StorageService.get<Trip[]>(localTripsKey) || [];
    const filtered = localTrips.filter(t => t.tripId !== tripId);
    await StorageService.set(localTripsKey, filtered);
  }

  /**
   * Get local trips
   */
  private async getLocalTrips(): Promise<Trip[]> {
    const localTripsKey = 'local_trips';
    return await StorageService.get<Trip[]>(localTripsKey) || [];
  }

  async getTrip(tripId: string): Promise<Trip> {
    const isOnline = await this.isOnline();
    
    // Try to get from local storage first
    try {
      const cached = await this.getFromLocalStorage<Trip>(`/api/trips/${tripId}`);
      if (cached && Object.keys(cached).length > 0) {
        // If offline, return cached immediately
        if (!isOnline) {
          return cached;
        }
        // If online, still return cached but also try to refresh in background
        // (we'll return cached for now to avoid blocking)
      }
    } catch {
      // Not in cache, continue to fetch
    }
    
    if (!isOnline) {
      // Try local trips
      const localTrips = await this.getLocalTrips();
      const localTrip = localTrips.find(t => t.tripId === tripId);
      if (localTrip) {
        return localTrip;
      }
      throw new Error('Trip not found in local storage and device is offline');
    }
    
    // Online: fetch from server
    try {
      const trip = await this.request<Trip>(`/api/trips/${tripId}`);
      // Save to local storage
      await this.saveLocalTrip(trip);
      return trip;
    } catch (error) {
      // If server fails, try local
      const localTrips = await this.getLocalTrips();
      const localTrip = localTrips.find(t => t.tripId === tripId);
      if (localTrip) {
        return localTrip;
      }
      throw error;
    }
  }

  async getUserTrips(status?: string): Promise<Trip[]> {
    const endpoint = status ? `/api/trips?status=${status}` : '/api/trips';
    const isOnline = await this.isOnline();
    
    // Get local trips
    const localTrips = await this.getLocalTrips();
    
    if (!isOnline) {
      // Return local trips when offline (exclude temp trips that have been synced)
      const filtered = localTrips.filter(trip => {
        // Only include temp trips or trips that don't start with temp-
        return !trip.tripId.startsWith('temp-') || true; // Include all for now
      });
      
      if (status) {
        return filtered.filter(trip => trip.status === status);
      }
      return filtered;
    }
    
    try {
      // Get server trips
      const serverTrips = await this.request<Trip[]>(endpoint);
      
      // Create a map of server trips by ID for quick lookup
      const serverTripMap = new Map(serverTrips.map(t => [t.tripId, t]));
      
      // Filter local trips: remove temp trips that have been synced (exist on server)
      // Keep temp trips that haven't been synced yet
      const uniqueLocalTrips = localTrips.filter(t => {
        // If it's a temp trip, check if it's been synced
        if (t.tripId.startsWith('temp-')) {
          // Check if there's a corresponding server trip (by creator and title match)
          const hasServerVersion = serverTrips.some(st => 
            st.creatorId === t.creatorId && 
            st.title === t.title &&
            Math.abs(new Date(st.createdAt).getTime() - new Date(t.createdAt).getTime()) < 60000 // Within 1 minute
          );
          return !hasServerVersion; // Keep if no server version found
        }
        // For non-temp trips, only keep if not on server (shouldn't happen, but safety check)
        return !serverTripMap.has(t.tripId);
      });
      
      // Combine: server trips first, then unique local trips
      const allTrips = [...serverTrips, ...uniqueLocalTrips];
      
      // Remove duplicates by tripId (server trips take priority)
      const uniqueTrips = Array.from(
        new Map(allTrips.map(t => [t.tripId, t])).values()
      );
      
      // Filter by status if provided
      if (status) {
        return uniqueTrips.filter(trip => trip.status === status);
      }
      
      return uniqueTrips;
    } catch (error) {
      // If request fails, return local trips
      console.error('Failed to fetch trips from server, using local trips:', error);
      if (status) {
        return localTrips.filter(trip => trip.status === status);
      }
      return localTrips;
    }
  }

  async updateTrip(tripId: string, updates: Partial<Trip>): Promise<Trip> {
    return this.request<Trip>(`/api/trips/${tripId}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  }

  async deleteTrip(tripId: string): Promise<void> {
    await this.request<void>(`/api/trips/${tripId}`, {
      method: 'DELETE',
    });
  }

  async addParticipants(
    tripId: string,
    participants: string[]
  ): Promise<{ participants: any[] }> {
    return this.request<{ participants: any[] }>(
      `/api/trips/${tripId}/participants`,
      {
        method: 'POST',
        body: JSON.stringify({ participants }),
      }
    );
  }

  async getPublicTrips(search?: string): Promise<Trip[]> {
    const endpoint = search
      ? `/api/trips/public/list?search=${encodeURIComponent(search)}`
      : '/api/trips/public/list';
    return this.request<Trip[]>(endpoint);
  }

  // Place APIs
  async addPlace(placeData: Partial<TripPlace>): Promise<TripPlace> {
    const isOnline = await this.isOnline();
    
    // Create a temporary place object for offline use
    const tempPlace: TripPlace = {
      placeId: `temp-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      tripId: placeData.tripId || '',
      name: placeData.name || '',
      coordinates: placeData.coordinates || { lat: 0, lng: 0 },
      visitedAt: placeData.visitedAt || new Date(),
      rating: placeData.rating,
      comment: placeData.comment,
      modeOfTravel: placeData.modeOfTravel,
      imageMetadata: placeData.imageMetadata,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    
    if (!isOnline) {
      // Store locally for immediate display
      const localPlacesKey = `local_places:${placeData.tripId}`;
      const existingPlaces = await StorageService.get<TripPlace[]>(localPlacesKey) || [];
      existingPlaces.push(tempPlace);
      await StorageService.set(localPlacesKey, existingPlaces);
      
      // Queue for sync
      await this.queueRequest('/api/places', 'POST', placeData);
      
      console.log('Place created offline, stored locally:', tempPlace.placeId);
      return tempPlace;
    }
    
    // Online: try to create on server
    try {
      const createdPlace = await this.request<TripPlace>('/api/places', {
        method: 'POST',
        body: JSON.stringify(placeData),
      });
      
      // Remove local temp version if exists
      const localPlacesKey = `local_places:${placeData.tripId}`;
      const existingPlaces = await StorageService.get<TripPlace[]>(localPlacesKey) || [];
      const filtered = existingPlaces.filter(p => p.placeId !== tempPlace.placeId);
      filtered.push(createdPlace);
      await StorageService.set(localPlacesKey, filtered);
      
      return createdPlace;
    } catch (error) {
      // If API fails, still save locally
      const localPlacesKey = `local_places:${placeData.tripId}`;
      const existingPlaces = await StorageService.get<TripPlace[]>(localPlacesKey) || [];
      existingPlaces.push(tempPlace);
      await StorageService.set(localPlacesKey, existingPlaces);
      await this.queueRequest('/api/places', 'POST', placeData);
      return tempPlace;
    }
  }

  async getTripPlaces(tripId: string): Promise<TripPlace[]> {
    const isOnline = await this.isOnline();
    
    // Get local places
    const localPlacesKey = `local_places:${tripId}`;
    const localPlaces = await StorageService.get<TripPlace[]>(localPlacesKey) || [];
    
    if (!isOnline) {
      // Return local places when offline
      return localPlaces.sort((a, b) => {
        const aTime = new Date(a.visitedAt).getTime();
        const bTime = new Date(b.visitedAt).getTime();
        return aTime - bTime;
      });
    }
    
    try {
      // Get server places
      const serverPlaces = await this.request<TripPlace[]>(`/api/places/trip/${tripId}`);
      
      // Create a map of server places by ID
      const serverPlaceMap = new Map(serverPlaces.map(p => [p.placeId, p]));
      
      // Filter local places: only keep temp places that haven't been synced
      const unsyncedLocalPlaces = localPlaces.filter(localPlace => {
        if (localPlace.placeId.startsWith('temp-')) {
          // Check if there's a corresponding server place (by name and coordinates)
          const hasServerVersion = serverPlaces.some(sp => 
            sp.name === localPlace.name &&
            Math.abs(sp.coordinates.lat - localPlace.coordinates.lat) < 0.001 &&
            Math.abs(sp.coordinates.lng - localPlace.coordinates.lng) < 0.001 &&
            Math.abs(new Date(sp.visitedAt).getTime() - new Date(localPlace.visitedAt).getTime()) < 60000
          );
          return !hasServerVersion; // Keep if no server version
        }
        return !serverPlaceMap.has(localPlace.placeId);
      });
      
      // Combine: server places + unsynced local places
      const allPlaces = [...serverPlaces, ...unsyncedLocalPlaces];
      
      // Remove duplicates by placeId (server places take priority)
      const uniquePlaces = Array.from(
        new Map(allPlaces.map(p => [p.placeId, p])).values()
      );
      
      // Sort by visited date
      return uniquePlaces.sort((a, b) => {
        const aTime = new Date(a.visitedAt).getTime();
        const bTime = new Date(b.visitedAt).getTime();
        return aTime - bTime;
      });
    } catch (error) {
      // If request fails, return local places
      console.error('Failed to fetch places from server, using local places:', error);
      return localPlaces.sort((a, b) => {
        const aTime = new Date(a.visitedAt).getTime();
        const bTime = new Date(b.visitedAt).getTime();
        return aTime - bTime;
      });
    }
  }

  async updatePlace(
    placeId: string,
    updates: Partial<TripPlace>
  ): Promise<TripPlace> {
    return this.request<TripPlace>(`/api/places/${placeId}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  }

  async deletePlace(placeId: string): Promise<void> {
    await this.request<void>(`/api/places/${placeId}`, {
      method: 'DELETE',
    });
  }

  // Expense APIs
  async createExpense(
    expenseData: Partial<TripExpense>
  ): Promise<TripExpense> {
    return this.request<TripExpense>('/api/expenses', {
      method: 'POST',
      body: JSON.stringify(expenseData),
    });
  }

  async getTripExpenses(tripId: string): Promise<TripExpense[]> {
    return this.request<TripExpense[]>(`/api/expenses/trip/${tripId}`);
  }

  async getExpenseSummary(tripId: string): Promise<ExpenseSummary> {
    return this.request<ExpenseSummary>(
      `/api/expenses/trip/${tripId}/summary`
    );
  }

  async updateExpense(
    expenseId: string,
    expenseData: Partial<TripExpense>
  ): Promise<TripExpense> {
    return this.request<TripExpense>(`/api/expenses/${expenseId}`, {
      method: 'PATCH',
      body: JSON.stringify(expenseData),
    });
  }

  async deleteExpense(expenseId: string): Promise<void> {
    await this.request<void>(`/api/expenses/${expenseId}`, {
      method: 'DELETE',
    });
  }

  // Route APIs
  async recordRoutePoints(
    tripId: string,
    points: any[],
    modeOfTravel: string
  ): Promise<TripRoute> {
    return this.request<TripRoute>(`/api/routes/${tripId}/points`, {
      method: 'POST',
      body: JSON.stringify({ points, modeOfTravel }),
    });
  }

  async getTripRoutes(tripId: string): Promise<TripRoute[]> {
    return this.request<TripRoute[]>(`/api/routes/${tripId}`);
  }

  // AI APIs
  async rewriteText(
    request: RewriteRequest
  ): Promise<RewriteResponse> {
    return this.request<RewriteResponse>('/api/ai/rewrite', {
      method: 'POST',
      body: JSON.stringify(request),
    });
  }

  // User APIs
  async searchUsers(query: string): Promise<User[]> {
    return this.request<User[]>(
      `/api/users/search?q=${encodeURIComponent(query)}`
    );
  }

  async updateUser(updates: {
    country?: string;
    defaultCurrency?: string;
  }): Promise<User> {
    return this.request<User>('/api/users/me', {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  }

  // Upload APIs
  async uploadImage(
    fileUri: string,
    isPublic: boolean = false
  ): Promise<{ url: string; isPublic: boolean }> {
    const isOnline = await this.isOnline();
    
    // Generate a local image ID for offline images
    const localImageId = `local-img-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const localImageData = {
      url: fileUri, // Use local URI for now
      isPublic,
      localUri: fileUri,
      localId: localImageId,
      needsUpload: true,
    };

    if (!isOnline) {
      // Store locally for offline use
      await this.saveLocalImage(localImageId, localImageData);
      
      // Queue for upload when online
      await this.queueImageUpload(localImageId, fileUri, isPublic);
      
      console.log('Image stored locally for offline use:', localImageId);
      // Return local image data (will be replaced with server URL after sync)
      return {
        url: fileUri, // Local URI
        isPublic,
      };
    }

    // Online: try to upload
    try {
      const result = await this.uploadImageToServer(fileUri, isPublic);
      
      // If successful, remove from local queue if it exists
      await this.removeLocalImage(localImageId);
      
      return result;
    } catch (error) {
      // If upload fails, still save locally and queue for retry
      console.warn('Image upload failed, storing locally:', error);
      await this.saveLocalImage(localImageId, localImageData);
      await this.queueImageUpload(localImageId, fileUri, isPublic);
      
      // Return local image data
      return {
        url: fileUri,
        isPublic,
      };
    }
  }

  /**
   * Upload image to server (public for sync service)
   */
  async uploadImageToServer(
    fileUri: string,
    isPublic: boolean = false
  ): Promise<{ url: string; isPublic: boolean }> {
    const formData = new FormData();
    formData.append('image', {
      uri: fileUri,
      type: 'image/jpeg',
      name: 'photo.jpg',
    } as any);
    formData.append('isPublic', isPublic.toString());

    const headers: Record<string, string> = {};
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    const response = await fetch(`${this.baseUrl}/api/upload/image`, {
      method: 'POST',
      headers,
      body: formData,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(error.error || `HTTP ${response.status}`);
    }

    const result: ApiResponse<{ url: string; isPublic: boolean }> =
      await response.json();
    if (!result.success || !result.data) {
      throw new Error(result.error || 'Failed to upload image');
    }
    return result.data;
  }

  /**
   * Save image to local storage
   */
  private async saveLocalImage(
    imageId: string,
    imageData: { url: string; isPublic: boolean; localUri: string; localId: string; needsUpload: boolean }
  ): Promise<void> {
    const localImagesKey = 'local_images';
    const localImages = await StorageService.get<Record<string, any>>(localImagesKey) || {};
    localImages[imageId] = imageData;
    await StorageService.set(localImagesKey, localImages);
  }

  /**
   * Remove image from local storage (public for sync service)
   */
  async removeLocalImage(imageId: string): Promise<void> {
    const localImagesKey = 'local_images';
    const localImages = await StorageService.get<Record<string, any>>(localImagesKey) || {};
    delete localImages[imageId];
    await StorageService.set(localImagesKey, localImages);
  }

  /**
   * Queue image for upload
   */
  private async queueImageUpload(
    imageId: string,
    fileUri: string,
    isPublic: boolean
  ): Promise<void> {
    const pendingUploadsKey = 'pending_image_uploads';
    const pendingUploads = await StorageService.get<Array<{
      imageId: string;
      fileUri: string;
      isPublic: boolean;
    }>>(pendingUploadsKey) || [];
    
    // Don't add duplicates
    if (!pendingUploads.find(u => u.imageId === imageId)) {
      pendingUploads.push({ imageId, fileUri, isPublic });
      await StorageService.set(pendingUploadsKey, pendingUploads);
    }
  }

  /**
   * Get pending image uploads
   */
  async getPendingImageUploads(): Promise<Array<{
    imageId: string;
    fileUri: string;
    isPublic: boolean;
  }>> {
    const pendingUploadsKey = 'pending_image_uploads';
    return await StorageService.get<Array<{
      imageId: string;
      fileUri: string;
      isPublic: boolean;
    }>>(pendingUploadsKey) || [];
  }

  /**
   * Remove pending image upload
   */
  async removePendingImageUpload(imageId: string): Promise<void> {
    const pendingUploadsKey = 'pending_image_uploads';
    const pendingUploads = await StorageService.get<Array<{
      imageId: string;
      fileUri: string;
      isPublic: boolean;
    }>>(pendingUploadsKey) || [];
    
    const filtered = pendingUploads.filter(u => u.imageId !== imageId);
    await StorageService.set(pendingUploadsKey, filtered);
  }
}

export default new ApiService();

