import NetInfo from '@react-native-community/netinfo';
import ApiService from '../api/ApiService';
import OfflineQueue from '../storage/OfflineQueue';
import StorageService from '../storage/StorageService';
import type { OfflineAction } from '@types';

/**
 * Sync Service - Handles syncing offline data when connection is restored
 * Automatically processes queued actions and clears local storage after successful sync
 */
class SyncService {
  private isSyncing = false;
  private syncListeners: Array<(isSyncing: boolean) => void> = [];

  constructor() {
    // Listen for network state changes
    NetInfo.addEventListener((state) => {
      if (state.isConnected && !this.isSyncing) {
        this.sync();
      }
    });
  }

  /**
   * Add a listener for sync status changes
   */
  addSyncListener(listener: (isSyncing: boolean) => void): () => void {
    this.syncListeners.push(listener);
    return () => {
      this.syncListeners = this.syncListeners.filter((l) => l !== listener);
    };
  }

  /**
   * Notify all listeners of sync status
   */
  private notifyListeners(isSyncing: boolean): void {
    this.syncListeners.forEach((listener) => listener(isSyncing));
  }

  /**
   * Manually trigger sync
   */
  async sync(): Promise<void> {
    if (this.isSyncing) {
      return;
    }

    const isOnline = await NetInfo.fetch().then((state) => state.isConnected);
    if (!isOnline) {
      console.log('Device is offline, cannot sync');
      return;
    }

    this.isSyncing = true;
    this.notifyListeners(true);

    try {
      const queue = await OfflineQueue.getQueue();
      console.log(`Syncing ${queue.length} queued actions...`);

      // Sort actions: trips first, then places (so trip IDs are resolved before place sync)
      const sortedQueue = [...queue].sort((a, b) => {
        if (a.entity === 'TRIP' && b.entity !== 'TRIP') return -1;
        if (a.entity !== 'TRIP' && b.entity === 'TRIP') return 1;
        return 0;
      });

      // Process trip actions first, then others
      const tripActions = sortedQueue.filter(a => a.entity === 'TRIP');
      const otherActions = sortedQueue.filter(a => a.entity !== 'TRIP');
      
      // Process trip actions first - sequentially to ensure mappings are stored
      const tripResults: PromiseSettledResult<any>[] = [];
      for (const action of tripActions) {
        try {
          const result = await this.processAction(action);
          tripResults.push({ status: 'fulfilled', value: result });
          
          // If this was a CREATE action, store the mapping from temp ID to real ID
          if (action.type === 'CREATE' && result && result.tripId) {
            const tempTripId = action.data.body?.tripId || action.data.body?.tripId;
            if (tempTripId && tempTripId.startsWith('temp-') && result.tripId !== tempTripId) {
              await StorageService.set(`trip_id_mapping:${tempTripId}`, result.tripId);
              console.log(`Stored trip ID mapping: ${tempTripId} -> ${result.tripId}`);
            }
          }
        } catch (error) {
          tripResults.push({ status: 'rejected', reason: error });
        }
      }
      
      // Wait a bit for trip ID mappings to be stored and propagated
      await new Promise(resolve => setTimeout(resolve, 300));
      
      // Now process other actions (places, etc.) - they can now resolve trip IDs
      const otherResults = await Promise.allSettled(
        otherActions.map((action) => this.processAction(action))
      );
      
      // Combine results in sorted order
      const results: PromiseSettledResult<any>[] = [];
      let tripIndex = 0;
      let otherIndex = 0;
      for (const action of sortedQueue) {
        if (action.entity === 'TRIP') {
          results.push(tripResults[tripIndex++]);
        } else {
          results.push(otherResults[otherIndex++]);
        }
      }

      // Track successful actions (we'll process them individually below)
      const successfulActions: string[] = [];
      results.forEach((result, index) => {
        if (result.status === 'fulfilled') {
          successfulActions.push(sortedQueue[index].id);
        } else {
          const errorMessage = result.reason?.message || result.reason?.toString() || '';
          // Only log errors that aren't about removing from queue (those are handled silently)
          if (!errorMessage.includes('removed from queue')) {
            console.error('Failed to sync action:', sortedQueue[index], result.reason);
          }
        }
      });

      // Process successful actions and update local storage
      for (let i = 0; i < results.length; i++) {
        const result = results[i];
        const action = sortedQueue[i];
        
        if (result.status === 'fulfilled') {
          // Remove from queue
          await OfflineQueue.removeAction(action.id);
          
          // If this was a trip creation, update the local trip with server response
          if (action.entity === 'TRIP' && action.type === 'CREATE' && action.data.method === 'POST') {
            try {
              // The server should return the created trip with real ID
              const responseData = (result as any).value;
              if (responseData && responseData.tripId) {
                const tempTripId = action.data.body?.tripId;
                if (tempTripId && tempTripId.startsWith('temp-')) {
                  // Remove old temp trip completely to prevent duplicates
                  const localTripsKey = 'local_trips';
                  const localTrips = await StorageService.get<any[]>(localTripsKey) || [];
                  
                  // Remove ALL instances of temp trip (in case of duplicates)
                  const filtered = localTrips.filter(t => t.tripId !== tempTripId);
                  
                  // Also remove any other temp trips with same title and creator (duplicate prevention)
                  const otherTempTrips = filtered.filter(t => 
                    !(t.tripId.startsWith('temp-') && 
                      t.creatorId === responseData.creatorId && 
                      t.title === responseData.title &&
                      Math.abs(new Date(t.createdAt).getTime() - new Date(responseData.createdAt).getTime()) < 60000)
                  );
                  
                  // Check if server trip already exists (prevent duplicates)
                  const serverTripExists = otherTempTrips.some(t => t.tripId === responseData.tripId);
                  if (!serverTripExists) {
                    otherTempTrips.push(responseData);
                  }
                  
                  await StorageService.set(localTripsKey, otherTempTrips);
                  
                  // Update cache - remove temp, add server version
                  await StorageService.remove(`cache:/api/trips/${tempTripId}`);
                  await StorageService.set(`cache:/api/trips/${responseData.tripId}`, responseData);
                  
                  // Store mapping for trip ID resolution (for places that reference this temp trip)
                  await StorageService.set(`trip_id_mapping:${tempTripId}`, responseData.tripId);
                  
                  // Update any pending place actions that reference this temp trip ID
                  const pendingQueue = await OfflineQueue.getQueue();
                  for (const pendingAction of pendingQueue) {
                    if (
                      pendingAction.entity === 'PLACE' &&
                      pendingAction.data.body?.tripId === tempTripId
                    ) {
                      // Update the trip ID in the pending action
                      pendingAction.data.body.tripId = responseData.tripId;
                      // Save the updated action back to the queue
                      await OfflineQueue.removeAction(pendingAction.id);
                      await OfflineQueue.addAction({
                        type: pendingAction.type,
                        entity: pendingAction.entity,
                        entityId: pendingAction.entityId,
                        data: pendingAction.data,
                      });
                      console.log(`Updated pending place action to use real trip ID: ${responseData.tripId}`);
                    }
                  }
                  
                  console.log(`Updated trip ID from ${tempTripId} to ${responseData.tripId}, removed duplicates`);
                }
              }
            } catch (error) {
              console.error('Error updating trip ID after sync:', error);
            }
          }
          
          // If this was a place creation, update local place with server response
          if (action.entity === 'PLACE' && action.type === 'CREATE' && action.data.method === 'POST') {
            try {
              const responseData = (result as any).value;
              if (responseData && responseData.placeId) {
                const tempPlaceId = action.data.body?.placeId || responseData.placeId;
                const tripId = action.data.body?.tripId;
                
                if (tempPlaceId.startsWith('temp-') && tripId) {
                  const localPlacesKey = `local_places:${tripId}`;
                  const localPlaces = await StorageService.get<any[]>(localPlacesKey) || [];
                  
                  // Remove temp place
                  const filtered = localPlaces.filter(p => p.placeId !== tempPlaceId);
                  
                  // Check if server place already exists
                  const serverPlaceExists = filtered.some(p => p.placeId === responseData.placeId);
                  if (!serverPlaceExists) {
                    filtered.push(responseData);
                  }
                  
                  await StorageService.set(localPlacesKey, filtered);
                  console.log(`Updated place ID from ${tempPlaceId} to ${responseData.placeId}`);
                }
              }
            } catch (error) {
              console.error('Error updating place ID after sync:', error);
            }
          }
        }
      }

      // Clear cached data after successful sync (only if all actions succeeded)
      if (successfulActions.length === sortedQueue.length && sortedQueue.length > 0) {
        await this.clearCachedData();
        // Also clean up local places that were synced
        if (typeof this.cleanupLocalPlaces === 'function') {
          await this.cleanupLocalPlaces(successfulActions, sortedQueue);
        }
      }

      // Sync pending image uploads
      await this.syncPendingImages();

      console.log(
        `Sync completed: ${successfulActions.length}/${queue.length} actions synced`
      );
    } catch (error) {
      console.error('Error during sync:', error);
    } finally {
      this.isSyncing = false;
      this.notifyListeners(false);
    }
  }

  /**
   * Sync pending image uploads
   */
  private async syncPendingImages(): Promise<void> {
    try {
      const pendingUploads = await ApiService.getPendingImageUploads();
      
      if (pendingUploads.length === 0) {
        return;
      }

      console.log(`Syncing ${pendingUploads.length} pending image uploads...`);

      for (const upload of pendingUploads) {
        try {
          // Try to upload the image
          const result = await ApiService.uploadImageToServer(upload.fileUri, upload.isPublic);
          
          // Update any places/entities that reference this local image
          await this.updateImageReferences(upload.imageId, result.url);
          
          // Remove from pending queue
          await ApiService.removePendingImageUpload(upload.imageId);
          await ApiService.removeLocalImage(upload.imageId);
          
          console.log(`Successfully synced image: ${upload.imageId}`);
        } catch (error: any) {
          // If image is deleted, permission denied, or file not found, skip it gracefully
          const errorMessage = error.message || error.toString() || '';
          if (
            errorMessage.includes('ENOENT') ||
            errorMessage.includes('permission') ||
            errorMessage.includes('not found') ||
            errorMessage.includes('Network request failed') ||
            errorMessage.includes('No such file') ||
            errorMessage.includes('File not found') ||
            errorMessage.includes('Permission denied')
          ) {
            console.warn(`Image upload failed (file may be deleted or permission changed): ${upload.imageId}`, errorMessage);
            // Remove from queue - ignore this image
            await ApiService.removePendingImageUpload(upload.imageId);
            await ApiService.removeLocalImage(upload.imageId);
          } else {
            console.error(`Failed to sync image ${upload.imageId}:`, error);
            // Keep in queue for retry on next sync
          }
        }
      }
    } catch (error) {
      console.error('Error syncing pending images:', error);
    }
  }

  /**
   * Update image references in local storage
   */
  private async updateImageReferences(localImageId: string, serverUrl: string): Promise<void> {
    try {
      // Update local trips that might reference this image
      const localTripsKey = 'local_trips';
      const localTrips = await StorageService.get<any[]>(localTripsKey) || [];
      
      let updated = false;
      for (const trip of localTrips) {
        // Check cover image
        if (trip.coverImage === localImageId || trip.coverImage?.includes(localImageId)) {
          trip.coverImage = serverUrl;
          updated = true;
        }
      }
      
      if (updated) {
        await StorageService.set(localTripsKey, localTrips);
      }
    } catch (error) {
      console.error('Error updating image references:', error);
    }
  }

  /**
   * Resolve temporary trip ID to real trip ID
   */
  private async resolveTripId(tempTripId: string): Promise<string | null> {
    if (!tempTripId || !tempTripId.startsWith('temp-')) {
      return tempTripId; // Not a temp ID, return as is
    }

    try {
      // First check if we have a stored mapping (from trip sync)
      const mapping = await StorageService.get<string>(`trip_id_mapping:${tempTripId}`);
      if (mapping) {
        console.log(`Resolved trip ID from mapping: ${tempTripId} -> ${mapping}`);
        return mapping;
      }

      // Check local trips for the real ID
      const localTripsKey = 'local_trips';
      const localTrips = await StorageService.get<any[]>(localTripsKey) || [];
      
      // Find the temp trip
      const tempTrip = localTrips.find(t => t.tripId === tempTripId);
      if (tempTrip) {
        // Look for the real trip with same metadata
        const realTrip = localTrips.find(t => 
          !t.tripId.startsWith('temp-') &&
          t.creatorId === tempTrip.creatorId &&
          t.title === tempTrip.title &&
          Math.abs(new Date(t.createdAt).getTime() - new Date(tempTrip.createdAt).getTime()) < 60000
        );
        
        if (realTrip) {
          // Store the mapping for future use
          await StorageService.set(`trip_id_mapping:${tempTripId}`, realTrip.tripId);
          console.log(`Resolved trip ID from local trips: ${tempTripId} -> ${realTrip.tripId}`);
          return realTrip.tripId;
        }
        
        // If not found locally, try fetching from server (trip might have been synced)
        try {
          const userTrips = await ApiService.getUserTrips();
          const matchingTrip = userTrips.find(t => 
            t.creatorId === tempTrip.creatorId &&
            t.title === tempTrip.title &&
            Math.abs(new Date(t.createdAt).getTime() - new Date(tempTrip.createdAt).getTime()) < 60000
          );
          
          if (matchingTrip) {
            await StorageService.set(`trip_id_mapping:${tempTripId}`, matchingTrip.tripId);
            console.log(`Resolved trip ID from server: ${tempTripId} -> ${matchingTrip.tripId}`);
            return matchingTrip.tripId;
          }
        } catch (error) {
          // Server fetch failed, continue with null
          console.warn('Failed to fetch trips from server for ID resolution:', error);
        }
      }

      return null;
    } catch (error) {
      console.error('Error resolving trip ID:', error);
      return null;
    }
  }

  /**
   * Process a single offline action
   * Returns the response data for POST requests (to update local IDs)
   */
  private async processAction(action: OfflineAction): Promise<any> {
    let { endpoint, method, body } = action.data;

    // If this is a place action with a temporary trip ID, resolve it first
    if (action.entity === 'PLACE' && body?.tripId && body.tripId.startsWith('temp-')) {
      const tempTripId = body.tripId;
      const realTripId = await this.resolveTripId(tempTripId);
      if (realTripId && realTripId !== tempTripId) {
        // Update the body with the real trip ID
        body = { ...body, tripId: realTripId };
        console.log(`Resolved trip ID from ${tempTripId} to ${realTripId} for place sync`);
      } else {
        // Try one more time - check if trip was just synced in this batch
        // This handles the case where trip syncs before place in the same sync cycle
        const localTripsKey = 'local_trips';
        const localTrips = await StorageService.get<any[]>(localTripsKey) || [];
        
        // Find the temp trip to get its metadata
        const tempTrip = localTrips.find(t => t.tripId === tempTripId);
        if (tempTrip) {
          // Look for a real trip that matches (same creator, title, and time)
          const realTrip = localTrips.find(t => 
            !t.tripId.startsWith('temp-') &&
            t.creatorId === tempTrip.creatorId &&
            t.title === tempTrip.title &&
            Math.abs(new Date(t.createdAt).getTime() - new Date(tempTrip.createdAt).getTime()) < 60000
          );
          
          if (realTrip) {
            body = { ...body, tripId: realTrip.tripId };
            // Store mapping for future use
            await StorageService.set(`trip_id_mapping:${tempTripId}`, realTrip.tripId);
            console.log(`Resolved trip ID from ${tempTripId} to ${realTrip.tripId} for place sync (found in local trips)`);
          } else {
            // Trip not found - remove this place action from queue as it can't be synced
            console.log(`Removing place action with unresolvable trip ID ${tempTripId} from queue`);
            await OfflineQueue.removeAction(action.id);
            throw new Error(`Trip ${tempTripId} not found - removed from queue`);
          }
        } else {
          // Trip not found locally - remove this place action from queue
          console.log(`Removing place action with unresolvable trip ID ${tempTripId} from queue`);
          await OfflineQueue.removeAction(action.id);
          throw new Error(`Trip ${tempTripId} not found - removed from queue`);
        }
      }
    }

    try {
      switch (method) {
        case 'POST':
          return await ApiService.makeRequest(endpoint, {
            method: 'POST',
            body: JSON.stringify(body),
          });
        case 'PATCH':
          return await ApiService.makeRequest(endpoint, {
            method: 'PATCH',
            body: JSON.stringify(body),
          });
        case 'PUT':
          return await ApiService.makeRequest(endpoint, {
            method: 'PUT',
            body: JSON.stringify(body),
          });
        case 'DELETE':
          await ApiService.makeRequest(endpoint, {
            method: 'DELETE',
          });
          return null;
        default:
          console.warn(`Unknown method: ${method}`);
          return null;
      }
    } catch (error) {
      console.error(`Failed to process action ${action.id}:`, error);
      throw error;
    }
  }

  /**
   * Clear cached data after successful sync
   */
  private async clearCachedData(): Promise<void> {
    try {
      const allKeys = await StorageService.getAllKeys('cache:');
      if (allKeys.length > 0) {
        await StorageService.multiRemove(allKeys);
        console.log(`Cleared ${allKeys.length} cached items`);
      }
    } catch (error) {
      console.error('Error clearing cached data:', error);
    }
  }

  /**
   * Get current sync status
   */
  getSyncStatus(): boolean {
    return this.isSyncing;
  }

  /**
   * Get queue size
   */
  async getQueueSize(): Promise<number> {
    return OfflineQueue.getQueueSize();
  }

  /**
   * Clean up local places after successful sync
   */
  private async cleanupLocalPlaces(
    successfulActionIds: string[],
    queue: OfflineAction[]
  ): Promise<void> {
    try {
      const placeActions = queue.filter(
        (action) =>
          successfulActionIds.includes(action.id) &&
          action.entity === 'PLACE' &&
          action.type === 'CREATE'
      );

      for (const action of placeActions) {
        const tripId = action.data.body?.tripId;
        if (tripId) {
          const localPlacesKey = `local_places:${tripId}`;
          const localPlaces = await StorageService.get<any[]>(localPlacesKey) || [];
          // Remove synced places (they'll be fetched from server now)
          const filtered = localPlaces.filter(
            (place) => !place.placeId.startsWith('temp-')
          );
          if (filtered.length > 0) {
            await StorageService.set(localPlacesKey, filtered);
          } else {
            await StorageService.remove(localPlacesKey);
          }
        }
      }
    } catch (error) {
      console.error('Error cleaning up local places:', error);
    }
  }
}

// Export singleton instance
export default new SyncService();

