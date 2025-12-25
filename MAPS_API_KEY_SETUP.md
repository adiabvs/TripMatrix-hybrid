# Google Maps API Key Setup

## Issue
The app is showing a quick error about "API key not found" for `com.google.android.geo.API_KEY`.

## Solution

### Step 1: Enable Maps SDK for Android in Google Cloud Console

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Select your project: **tripmatrix-auth**
3. Navigate to **APIs & Services** > **Library**
4. Search for "Maps SDK for Android"
5. Click on it and click **Enable**

### Step 2: Verify API Key Restrictions

1. Go to **APIs & Services** > **Credentials**
2. Find your API key: `YOUR_API_KEY_HERE` (replace with your actual key)
3. Click on it to edit
4. Under **API restrictions**, make sure:
   - **Maps SDK for Android** is enabled
   - Or set to **Don't restrict key** (for development)
5. Under **Application restrictions**:
   - For development: Set to **None** or add your package name: `com.tripmatrix.mobile`
   - For production: Add your app's SHA-1 fingerprint

### Step 3: Rebuild the App

After enabling the Maps SDK, rebuild the app:

```bash
cd android
./gradlew clean
cd ..
npm start -- --reset-cache
```

Then rebuild and install:
```bash
npm run android
```

### Step 4: Verify the API Key in AndroidManifest.xml

The API key should be in `android/app/src/main/AndroidManifest.xml`:

```xml
<meta-data
  android:name="com.google.android.geo.API_KEY"
  android:value="YOUR_API_KEY_HERE" />
```

## Alternative: Use OpenStreetMap (Completely Free)

If you want to avoid Google Maps API key requirements entirely, we can switch to OpenStreetMap using a WebView. This requires:
- Installing `react-native-webview`
- Creating a custom map component using Leaflet.js
- No API keys needed

Let me know if you'd like to implement this alternative!


