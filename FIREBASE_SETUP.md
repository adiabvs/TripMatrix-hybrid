# Firebase Setup Guide

## ⚠️ Important: Initialize Native Project First

**Before downloading `google-services.json`, you need to have the `android/` folder structure.**

If you don't see `android/app/build.gradle` file, please follow the **INITIAL_SETUP.md** guide first to initialize the React Native native project structure.

## Downloading google-services.json (Android)

### Step 1: Go to Firebase Console

1. Open your browser and go to [Firebase Console](https://console.firebase.google.com/)
2. Select your Firebase project (or create a new one if you don't have one)

### Step 2: Add Android App to Firebase Project

1. In the Firebase Console, click on the **Project Settings** (gear icon) in the left sidebar
2. Scroll down to the **Your apps** section
3. Click on the **Android** icon (or click "Add app" if you don't have an Android app yet)

### Step 3: Register Your Android App

1. Enter your **Android package name** (e.g., `com.tripmatrix.mobile`)
   - **Note**: If you don't have the `android/app/build.gradle` file yet, you'll need to initialize the React Native project first (see "Initial Setup" section below)
   - Once initialized, the package name should match the `applicationId` in your `android/app/build.gradle` file
2. Enter an **App nickname** (optional, e.g., "TripMatrix Android")
3. Enter **Debug signing certificate SHA-1** (optional for now, but needed for Google Sign-In)
4. Click **Register app**

### Step 4: Download google-services.json

1. After registering, you'll see a **Download google-services.json** button
2. Click it to download the file
3. **IMPORTANT**: Save this file - you'll need to place it in your project

### Step 5: Place google-services.json in Your Project

**Location for Android:**
```
TripMatrix-hybrid/
└── android/
    └── app/
        └── google-services.json  ← Place it here
```

**Steps:**
1. Create the `android/app/` directory if it doesn't exist
2. Copy the downloaded `google-services.json` file
3. Paste it into `android/app/` directory

### Step 6: Verify File Structure

Your project structure should look like:
```
TripMatrix-hybrid/
├── android/
│   ├── app/
│   │   ├── google-services.json  ← Here
│   │   ├── build.gradle
│   │   └── ...
│   └── ...
├── src/
├── App.tsx
└── ...
```

## Downloading GoogleService-Info.plist (iOS)

### Step 1: Add iOS App to Firebase Project

1. In Firebase Console → Project Settings
2. Scroll to **Your apps** section
3. Click on the **iOS** icon (or "Add app")

### Step 2: Register Your iOS App

1. Enter your **iOS bundle ID** (e.g., `com.tripmatrix.mobile`)
   - This should match the bundle identifier in your Xcode project
2. Enter an **App nickname** (optional)
3. Enter **App Store ID** (optional)
4. Click **Register app**

### Step 3: Download GoogleService-Info.plist

1. Click **Download GoogleService-Info.plist**
2. Save the file

### Step 4: Add to Xcode Project

1. Open your project in Xcode
2. Right-click on your project folder in the navigator
3. Select **Add Files to "[Project Name]"**
4. Select the downloaded `GoogleService-Info.plist` file
5. Make sure **"Copy items if needed"** is checked
6. Click **Add**

**Location in Xcode project:**
```
YourProject/
└── GoogleService-Info.plist  ← Should be at root level
```

## Getting SHA-1 Fingerprint (For Google Sign-In on Android)

### For Debug Build:

```bash
cd android
./gradlew signingReport
```

Look for the SHA-1 fingerprint in the output under "Variant: debug"

### For Release Build:

```bash
keytool -list -v -keystore android/app/debug.keystore -alias androiddebugkey -storepass android -keypass android
```

### Add SHA-1 to Firebase:

1. Go to Firebase Console → Project Settings
2. Select your Android app
3. Click **Add fingerprint**
4. Paste your SHA-1 fingerprint
5. Click **Save**

## Getting Web Client ID (For Google Sign-In)

1. Go to Firebase Console → Project Settings
2. Scroll to **Your apps** section
3. Click on the **Web** app (or create one if it doesn't exist)
4. Copy the **Web client ID** (looks like: `xxxxx.apps.googleusercontent.com`)

### Use in Your App:

Update `src/services/auth/AuthService.ts`:

```typescript
await googleSignIn.configure({
  webClientId: 'YOUR_WEB_CLIENT_ID_HERE', // Paste the Web client ID here
});
```

Or set it as an environment variable:

```bash
# .env file
GOOGLE_WEB_CLIENT_ID=your-web-client-id-here
```

## Verify Setup

### Android:

1. Check that `google-services.json` is in `android/app/`
2. Verify `android/build.gradle` includes:
   ```gradle
   dependencies {
       classpath 'com.google.gms:google-services:4.4.0'
   }
   ```
3. Verify `android/app/build.gradle` includes:
   ```gradle
   apply plugin: 'com.google.gms.google-services'
   ```

### iOS:

1. Check that `GoogleService-Info.plist` is in your Xcode project
2. Verify it's added to the target in Build Phases → Copy Bundle Resources

## Troubleshooting

### Android: "google-services.json not found"

- Make sure the file is in `android/app/google-services.json`
- Check the file name is exactly `google-services.json` (case-sensitive)
- Clean and rebuild: `cd android && ./gradlew clean && cd ..`

### iOS: "GoogleService-Info.plist not found"

- Make sure the file is added to your Xcode project
- Check it's included in the target's Copy Bundle Resources
- Clean build folder in Xcode (Cmd+Shift+K)

### Google Sign-In not working

- Verify SHA-1 fingerprint is added in Firebase Console
- Check Web Client ID is correct
- Ensure Google Sign-In is enabled in Firebase Console → Authentication → Sign-in method

## Security Note

⚠️ **Important**: 
- Never commit `google-services.json` or `GoogleService-Info.plist` to public repositories
- Add them to `.gitignore` if your repo is public
- These files contain project-specific configuration but are generally safe to include in private repos

