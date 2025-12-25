# TripMatrix Mobile App - Setup Guide

## Prerequisites

1. **Node.js** (>= 18.0.0)
2. **React Native CLI**
3. **Android Studio** (for Android development)
4. **Xcode** (for iOS development, macOS only)
5. **Firebase Project** with Authentication enabled

## Installation Steps

### 1. Install Dependencies

```bash
npm install
# or
yarn install
```

### 2. Firebase Setup

#### Android

1. Go to Firebase Console → Project Settings
2. Download `google-services.json`
3. Place it in `android/app/` directory

#### iOS

1. Go to Firebase Console → Project Settings
2. Download `GoogleService-Info.plist`
3. Add it to your Xcode project

### 3. Configure Google Sign-In

1. Enable Google Sign-In in Firebase Console
2. Add your app's SHA-1 fingerprint (Android) or Bundle ID (iOS)
3. Get your Web Client ID from Firebase Console
4. Set it in your environment or update `AuthService.ts`

### 4. Configure API URL

Update the API URL in `src/services/api/ApiService.ts`:

```typescript
this.baseUrl = process.env.API_URL || 'https://your-api-url.com';
```

Or set environment variable:
```bash
export API_URL=https://your-api-url.com
```

### 5. Run the App

#### Android

```bash
npm run android
```

#### iOS

```bash
npm run ios
```

## Project Structure

```
TripMatrix-hybrid/
├── src/
│   ├── components/      # Reusable UI components
│   ├── contexts/        # React contexts
│   ├── navigation/      # Navigation setup
│   ├── screens/         # Screen components
│   ├── services/       # Core services
│   │   ├── api/        # API service
│   │   ├── auth/       # Auth service
│   │   ├── storage/    # Storage services
│   │   └── sync/       # Sync service
│   ├── types/          # TypeScript types
│   └── utils/          # Utility functions
├── App.tsx             # Main app component
├── index.js            # Entry point
└── package.json        # Dependencies
```

## Key Features

### Offline Support

- All operations work offline
- Data is queued and synced automatically when online
- Local storage is cleared after successful sync

### Services

- **StorageService**: AsyncStorage wrapper for local persistence
- **OfflineQueue**: Manages queue of offline actions
- **ApiService**: API client with offline support
- **SyncService**: Automatic sync when connection restored
- **AuthService**: Firebase authentication

## Troubleshooting

### Android Build Issues

1. Clean build:
```bash
cd android && ./gradlew clean && cd ..
```

2. Clear Metro cache:
```bash
npm start -- --reset-cache
```

### iOS Build Issues

1. Clean build:
```bash
cd ios && pod deintegrate && pod install && cd ..
```

2. Clear derived data in Xcode

### Firebase Issues

- Ensure `google-services.json` (Android) or `GoogleService-Info.plist` (iOS) is correctly placed
- Verify SHA-1 fingerprint is added in Firebase Console (Android)
- Check that Google Sign-In is enabled in Firebase Console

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

Create a `.env` file:
```
API_URL=https://your-api-url.com
GOOGLE_WEB_CLIENT_ID=your-client-id
```

## Notes

- The app automatically syncs when connection is restored
- Offline queue is processed in order
- Failed syncs are retried on next connection
- Cached data is only cleared after successful sync

