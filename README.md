# TripMatrix Mobile App

A React Native mobile application for tracking trips, managing expenses, and sharing travel experiences. Built with offline-first architecture that automatically syncs data when connection is restored.

## Features

- 🗺️ **Trip Management**: Create, view, and manage your trips
- 📍 **Places Tracking**: Track places you visit with photos and ratings
- 💰 **Expense Splitting**: Split expenses between trip participants
- 📸 **Photo Sharing**: Share photos with privacy controls
- 🔄 **Offline Support**: Full offline functionality with automatic sync
- 👥 **Social Features**: Share public trips and discover others' adventures
- 🔐 **Authentication**: Secure Firebase authentication

## Architecture

The app is built with a modular, offline-first architecture:

### Core Services

- **StorageService**: Handles local data persistence using AsyncStorage
- **OfflineQueue**: Manages queue of actions to sync when online
- **ApiService**: API client with automatic offline queue support
- **SyncService**: Automatically syncs queued actions when connection is restored
- **AuthService**: Firebase authentication wrapper

### Key Features

1. **Offline-First**: All data operations work offline and are queued for sync
2. **Automatic Sync**: When internet connection is restored, queued actions are automatically processed
3. **Data Cleanup**: After successful sync, cached data is cleared from local storage
4. **Modular Design**: Clean separation of concerns with reusable services

## Project Structure

```
src/
├── components/       # Reusable UI components
├── contexts/         # React contexts (Auth, etc.)
├── navigation/       # Navigation configuration
├── screens/          # Screen components
├── services/         # Core services
│   ├── api/         # API service with offline support
│   ├── auth/        # Authentication service
│   ├── storage/     # Local storage services
│   └── sync/        # Sync service
├── types/           # TypeScript type definitions
└── utils/           # Utility functions
```

## Setup

### Prerequisites

- Node.js >= 18.0.0
- React Native development environment set up
- Firebase project configured
- Android Studio / Xcode for mobile development

### Installation

1. Install dependencies:
```bash
npm install
# or
yarn install
```

2. Configure Firebase:
   - Add your Firebase configuration files (`google-services.json` for Android, `GoogleService-Info.plist` for iOS)
   - Set up Firebase Authentication with Google Sign-In

3. Configure API URL:
   - Set `API_URL` environment variable or update `src/services/api/ApiService.ts`

4. Run the app:
```bash
# Android
npm run android

# iOS
npm run ios
```

## Offline Functionality

### How It Works

1. **When Offline**:
   - All create/update/delete operations are queued locally
   - GET requests return cached data if available
   - User can continue using the app normally

2. **When Online**:
   - SyncService automatically detects connection
   - Queued actions are processed in order
   - Successful actions are removed from queue
   - Cached data is cleared after successful sync

3. **Sync Status**:
   - SyncStatus component shows current connection status
   - Displays number of pending actions
   - Shows sync progress

### Manual Sync

You can manually trigger sync:
```typescript
import SyncService from '@services/sync/SyncService';

await SyncService.sync();
```

## Development

### Type Checking
```bash
npm run type-check
```

### Linting
```bash
npm run lint
```

## Environment Variables

Create a `.env` file or configure:
- `API_URL`: Backend API URL (default: http://localhost:3001)
- `GOOGLE_WEB_CLIENT_ID`: Google Sign-In client ID

## Dependencies

- React Native 0.73.2
- React Navigation 6.x
- Firebase (Auth, Firestore, Storage)
- AsyncStorage for local persistence
- NetInfo for network status
- React Native Maps for location features

## License

Private project

