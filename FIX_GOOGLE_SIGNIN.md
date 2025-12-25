# Fix Google Sign-In DEVELOPER_ERROR

## Error: DEVELOPER_ERROR

This error means your app's SHA-1 fingerprint is not registered in Firebase Console.

## Solution

### Step 1: Get Your SHA-1 Fingerprint

Run this command in the `android` folder:
```bash
cd android
.\gradlew signingReport
```

Look for the SHA-1 fingerprint under `Variant: debug` → `SHA1:`

### Step 2: Add SHA-1 to Firebase Console

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Select your project: `tripmatrix-auth`
3. Go to **Project Settings** (gear icon)
4. Scroll to **Your apps** section
5. Click on your **Android app** (`com.tripmatrix.mobile`)
6. Click **"Add fingerprint"**
7. Paste your SHA-1 fingerprint
8. Click **Save**

### Step 3: Verify Web Client ID

Make sure the Web Client ID in `src/config/google.ts` is correct:
- It should be from Google Cloud Console → OAuth 2.0 Client IDs → Web application
- NOT the Android client ID from google-services.json

### Step 4: Wait and Retry

- Wait 5-10 minutes after adding SHA-1 (Firebase needs to propagate)
- Uninstall and reinstall the app
- Try signing in again

## Quick Check

Run this to get your SHA-1:
```bash
cd android
.\gradlew signingReport
```

Then add it to Firebase Console → Project Settings → Your apps → Android app → Add fingerprint



