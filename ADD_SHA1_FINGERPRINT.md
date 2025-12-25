# Add SHA-1 Fingerprint to Firebase

## DEVELOPER_ERROR Fix

The `DEVELOPER_ERROR` occurs because your app's SHA-1 fingerprint is not registered in Firebase Console.

## Your SHA-1 Fingerprint

```
5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25
```

## Steps to Add SHA-1

### Method 1: Firebase Console (Recommended)

1. **Go to Firebase Console:**
   - https://console.firebase.google.com/project/tripmatrix-auth/settings/general

2. **Navigate to Your App:**
   - Scroll down to **"Your apps"** section
   - Click on your **Android app** (`com.tripmatrix.mobile`)

3. **Add Fingerprint:**
   - Click **"Add fingerprint"** button
   - Paste your SHA-1: `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25`
   - Click **"Save"**

### Method 2: Direct Link

Go directly to your app settings:
- https://console.firebase.google.com/project/tripmatrix-auth/settings/general/android:com.tripmatrix.mobile

## After Adding SHA-1

1. **Wait 5-10 minutes** for Firebase to propagate the changes
2. **Uninstall the app** from your device:
   ```bash
   adb uninstall com.tripmatrix.mobile
   ```
3. **Reinstall the app:**
   ```bash
   npm run android
   ```
4. **Try signing in again**

## Verify It's Added

1. Go to Firebase Console → Project Settings
2. Check your Android app
3. You should see the SHA-1 fingerprint listed under "SHA certificate fingerprints"

## Additional Notes

- You may need to add SHA-256 as well (optional but recommended):
  ```
  FA:C6:17:45:DC:09:03:78:6F:B9:ED:E6:2A:96:2B:39:9F:73:48:F0:BB:6F:89:9B:83:32:66:75:91:03:3B:9C
  ```

- For production builds, you'll need to add the release keystore SHA-1 as well

## Still Not Working?

1. Verify the Web Client ID in `src/config/google.ts` is correct
2. Make sure Google Sign-In is enabled in Firebase Console → Authentication → Sign-in method
3. Check that the package name matches: `com.tripmatrix.mobile`
4. Wait longer (sometimes takes up to 15 minutes)



