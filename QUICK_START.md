# Quick Start Guide

## Step 1: Initialize Native Project Structure

You need the `android/` and `ios/` folders before you can use Firebase.

**Option A: Use the provided script (Easiest)**
```powershell
.\setup-native-project.ps1
```

**Option B: Manual setup**
1. Go to a temporary location (e.g., `C:\temp`)
2. Run: `npx @react-native-community/cli@latest init TempRNProject --version 0.73.2 --skip-install`
3. Copy the `android` folder from `TempRNProject` to your `TripMatrix-hybrid` folder
4. Delete the temporary project

## Step 2: Update Package Name

1. Open `android/app/build.gradle`
2. Find `applicationId` and set it to your desired package name:
   ```gradle
   android {
       defaultConfig {
           applicationId "com.tripmatrix.mobile"  // Change this
       }
   }
   ```

## Step 3: Download google-services.json

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Select your project → Project Settings (gear icon)
3. Scroll to "Your apps" → Click Android icon
4. Enter your package name (from Step 2)
5. Click "Register app"
6. Click "Download google-services.json"

## Step 4: Place google-services.json

Copy the downloaded file to:
```
TripMatrix-hybrid/
└── android/
    └── app/
        └── google-services.json  ← Place it here
```

## Step 5: Configure Android Build Files

### Update `android/build.gradle`:

Add to the `dependencies` section:
```gradle
dependencies {
    classpath 'com.google.gms:google-services:4.4.0'
}
```

### Update `android/app/build.gradle`:

Add at the bottom of the file:
```gradle
apply plugin: 'com.google.gms.google-services'
```

## Step 6: Install Dependencies

```bash
npm install
```

## Step 7: Run the App

```bash
# Start Metro bundler
npm start

# In another terminal, run Android
npm run android
```

## Troubleshooting

### "android folder doesn't exist"
→ Run Step 1 to initialize the native project structure

### "google-services.json not found"
→ Make sure the file is in `android/app/google-services.json` (not just `android/`)

### "Build failed"
→ Make sure you've added the Google Services plugin to both build.gradle files (Step 5)

## Need More Help?

- See `FIREBASE_SETUP.md` for detailed Firebase setup
- See `INITIAL_SETUP.md` for detailed native project setup
- See `SETUP.md` for general project setup

