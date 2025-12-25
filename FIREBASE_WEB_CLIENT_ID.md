# How to Get Web Client ID for Google Sign-In

## Option 1: Create Web App in Firebase (Recommended)

1. **Go to Firebase Console**: https://console.firebase.google.com
2. **Select your project**: `tripmatrix-auth`
3. **Go to Project Settings** (gear icon next to "Project Overview")
4. **Scroll down to "Your apps"** section
5. **Click "Add app"** → Select **Web** (</> icon)
6. **Register app**:
   - App nickname: `TripMatrix Web` (or any name)
   - **Don't check** "Also set up Firebase Hosting"
   - Click "Register app"
7. **Copy the config** - You'll see something like:
   ```javascript
   const firebaseConfig = {
     apiKey: "...",
     authDomain: "...",
     projectId: "tripmatrix-auth",
     // ...
   };
   ```
8. **The Web Client ID is NOT in this config directly!**

## Option 2: Get from Google Cloud Console (Easier)

1. **Go to Google Cloud Console**: https://console.cloud.google.com
2. **Select your project**: `tripmatrix-auth`
3. **Navigate to**: APIs & Services → Credentials
4. **Look for OAuth 2.0 Client IDs**:
   - You should see:
     - **Android client** (for your Android app)
     - **Web client** (for Web app) - **This is what you need!**
5. **If Web client doesn't exist**:
   - Click **"+ CREATE CREDENTIALS"** → **"OAuth client ID"**
   - Application type: **Web application**
   - Name: `TripMatrix Web Client`
   - Click **"CREATE"**
   - Copy the **Client ID** (looks like: `xxxxx.apps.googleusercontent.com`)

## Option 3: Use Android Client ID (Temporary Workaround)

If you can't create a Web app, you can temporarily use the Android client ID reversed, but this may not work properly. The proper solution is to create a Web OAuth client.

## After Getting the Web Client ID

Update `src/config/google.ts`:

```typescript
export const GOOGLE_WEB_CLIENT_ID = 'YOUR_WEB_CLIENT_ID_HERE.apps.googleusercontent.com';
```

## Quick Steps Summary

1. Go to: https://console.cloud.google.com/apis/credentials?project=tripmatrix-auth
2. Click **"+ CREATE CREDENTIALS"** → **"OAuth client ID"**
3. Select **"Web application"**
4. Name it: `TripMatrix Web`
5. Click **"CREATE"**
6. Copy the **Client ID**
7. Paste it in `src/config/google.ts`



