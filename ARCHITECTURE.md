# TripMatrix Mobile App - Architecture

## Overview

The TripMatrix mobile app is built with an **offline-first architecture** that ensures all functionality works seamlessly whether the device is online or offline. When offline, all operations are queued locally and automatically synced when connection is restored.

## Core Architecture Principles

1. **Offline-First**: All features work without internet connection
2. **Automatic Sync**: Data syncs automatically when connection is restored
3. **Modular Design**: Clean separation of concerns with reusable services
4. **Type Safety**: Full TypeScript support with shared types

## Service Layer

### StorageService

Handles all local data persistence using AsyncStorage.

**Key Methods:**
- `get<T>(key)`: Retrieve data from storage
- `set<T>(key, value)`: Store data in storage
- `remove(key)`: Remove data from storage
- `getAllKeys(pattern?)`: Get all keys matching pattern
- `clear()`: Clear all storage

**Usage:**
```typescript
import StorageService from '@services/storage/StorageService';

await StorageService.set('user', userData);
const user = await StorageService.get<User>('user');
```

### OfflineQueue

Manages queue of actions to sync when online.

**Key Methods:**
- `addAction(action)`: Add action to queue
- `getQueue()`: Get all queued actions
- `removeAction(actionId)`: Remove action from queue
- `clearQueue()`: Clear all queued actions
- `getQueueSize()`: Get number of queued actions

**Action Structure:**
```typescript
interface OfflineAction {
  id: string;
  type: 'CREATE' | 'UPDATE' | 'DELETE';
  entity: 'TRIP' | 'PLACE' | 'EXPENSE' | 'ROUTE';
  entityId: string;
  data: { endpoint: string; method: string; body: any };
  timestamp: number;
}
```

### ApiService

API client with automatic offline queue support.

**Features:**
- Automatically queues non-GET requests when offline
- Returns cached data for GET requests when offline
- Caches successful GET requests for offline access
- Handles authentication tokens

**Usage:**
```typescript
import ApiService from '@services/api/ApiService';

// Set auth token
ApiService.setToken(token);

// Make API calls (works offline)
const trips = await ApiService.getUserTrips();
const newTrip = await ApiService.createTrip(tripData);
```

**Offline Behavior:**
- **GET requests**: Returns cached data if available, otherwise empty array/object
- **POST/PATCH/DELETE**: Queued for sync, throws error to indicate queued status

### SyncService

Automatically syncs queued actions when connection is restored.

**Features:**
- Listens to network state changes
- Processes queued actions in order
- Removes successful actions from queue
- Clears cached data after successful sync
- Provides sync status listeners

**Usage:**
```typescript
import SyncService from '@services/sync/SyncService';

// Manual sync
await SyncService.sync();

// Listen to sync status
SyncService.addSyncListener((isSyncing) => {
  console.log('Syncing:', isSyncing);
});
```

**Sync Process:**
1. Check if device is online
2. Get all queued actions
3. Process each action sequentially
4. Remove successful actions from queue
5. Clear cached data if all actions succeeded

### AuthService

Firebase authentication wrapper.

**Key Methods:**
- `signInWithGoogle()`: Sign in with Google
- `signOut()`: Sign out user
- `getCurrentUser()`: Get current user
- `getIdToken()`: Get Firebase ID token
- `onAuthStateChanged(callback)`: Listen to auth state changes

## Data Flow

### Online Flow

```
User Action → ApiService → API Request → Server Response → Update UI
                                    ↓
                            Cache Response (GET only)
```

### Offline Flow

```
User Action → ApiService → Queue Action → Local Storage → Update UI
                                    ↓
                            Return Cached Data (GET)
```

### Sync Flow

```
Connection Restored → SyncService → Process Queue → API Requests → 
Remove from Queue → Clear Cache → Update UI
```

## Component Architecture

### Screens

- **HomeScreen**: Public trips discovery
- **TripsScreen**: User's trips list
- **TripDetailScreen**: Trip details with places and expenses
- **NewTripScreen**: Create new trip
- **AuthScreen**: Sign in screen
- **ProfileScreen**: User profile

### Components

- **SyncStatus**: Shows offline/online status and sync progress
- **TripCard**: Displays trip information in card format
- **LoadingSpinner**: Loading indicator

### Contexts

- **AuthContext**: Provides authentication state and methods

## State Management

- **React Context**: For global state (auth)
- **Local State**: For component-specific state
- **AsyncStorage**: For persistent offline data

## Network Detection

Uses `@react-native-community/netinfo` to:
- Detect network state changes
- Trigger automatic sync when online
- Show offline/online status to user

## Error Handling

- **Offline Errors**: Gracefully handled with queueing
- **API Errors**: Displayed to user with retry options
- **Sync Errors**: Actions remain in queue for retry

## Performance Considerations

1. **Caching**: GET requests are cached for offline access
2. **Queue Processing**: Actions processed sequentially to avoid conflicts
3. **Batch Operations**: Multiple items can be synced together
4. **Storage Cleanup**: Cached data cleared after successful sync

## Testing Strategy

1. **Unit Tests**: Test individual services
2. **Integration Tests**: Test service interactions
3. **E2E Tests**: Test offline/online scenarios

## Future Enhancements

- Conflict resolution for concurrent edits
- Background sync
- Incremental sync
- Offline data expiration
- Sync progress indicators

