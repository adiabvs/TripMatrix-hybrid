# Initial React Native Project Setup

## Important: Native Project Structure Required

Before you can download and use `google-services.json`, you need to initialize the React Native native project structure (Android and iOS folders).

## Option 1: Initialize New React Native Project (Recommended)

Since we've already created all the source code, we need to initialize the native project structure. Here's how:

### Step 1: Initialize React Native Project in a Temporary Location

```bash
# Create a temporary React Native project
npx react-native@latest init TempProject --version 0.73.2

# This will create a project with android/ and ios/ folders
```

### Step 2: Copy Native Folders to Your Project

```bash
# Copy the android folder
xcopy /E /I TempProject\android TripMatrix-hybrid\android

# Copy the ios folder (if on macOS)
xcopy /E /I TempProject\ios TripMatrix-hybrid\ios

# Clean up
rmdir /S TempProject
```

### Step 3: Update Package Name

1. Open `android/app/build.gradle`
2. Find `applicationId` and update it to your desired package name (e.g., `com.tripmatrix.mobile`)
3. Update the package name in `android/app/src/main/AndroidManifest.xml` if needed

## Option 2: Use React Native CLI to Add Native Folders

If you have React Native CLI installed globally:

```bash
# Make sure you're in the project directory
cd D:\PROJECTS\TripMatrix\TripMatrix-hybrid

# This might not work directly, but you can try:
npx @react-native-community/cli init --skip-install
```

## Option 3: Manual Setup (Advanced)

If the above don't work, you can manually create the Android project structure, but this is complex and not recommended.

## After Initialization

Once you have the `android/` folder:

1. **Update package name** in `android/app/build.gradle`:
   ```gradle
   android {
       defaultConfig {
           applicationId "com.tripmatrix.mobile"  // Your package name
       }
   }
   ```

2. **Then proceed with Firebase setup**:
   - Go to Firebase Console
   - Register your Android app with the package name from step 1
   - Download `google-services.json`
   - Place it in `android/app/google-services.json`

3. **Add Google Services plugin** to `android/build.gradle`:
   ```gradle
   dependencies {
       classpath 'com.google.gms:google-services:4.4.0'
   }
   ```

4. **Apply plugin** in `android/app/build.gradle`:
   ```gradle
   apply plugin: 'com.google.gms.google-services'
   ```

## Verify Setup

After setup, your project structure should look like:

```
TripMatrix-hybrid/
├── android/
│   ├── app/
│   │   ├── build.gradle          ← Should exist
│   │   ├── google-services.json  ← Place Firebase file here
│   │   └── src/
│   └── build.gradle
├── ios/                          ← For iOS development
├── src/                          ← Your source code (already exists)
├── App.tsx
└── package.json
```

## Quick Start Script

**Easiest way**: Run the provided PowerShell script:

```powershell
# From the project root directory
.\setup-native-project.ps1
```

**Or manually**:

1. Create a temporary React Native project in a different location:
   ```powershell
   cd $env:TEMP
   npx @react-native-community/cli@latest init TempRNProject --version 0.73.2 --skip-install
   ```

2. Copy the android folder to your project:
   ```powershell
   cd D:\PROJECTS\TripMatrix\TripMatrix-hybrid
   Copy-Item -Path "$env:TEMP\TempRNProject\android" -Destination ".\android" -Recurse -Force
   ```

3. Copy the ios folder (if needed):
   ```powershell
   Copy-Item -Path "$env:TEMP\TempRNProject\ios" -Destination ".\ios" -Recurse -Force
   ```

4. Clean up:
   ```powershell
   Remove-Item -Path "$env:TEMP\TempRNProject" -Recurse -Force
   ```

## Troubleshooting

### "Command not found: react-native"

Make sure you have React Native CLI or use npx:
```bash
npx react-native@latest init TempProject
```

### "Project already exists"

The temp project name might conflict. Use a different name:
```bash
npx react-native@latest init TempRNProject --version 0.73.2
```

### After copying, dependencies need linking

Some native modules might need linking. Run:
```bash
npm install
cd android
./gradlew clean
cd ..
```

## Next Steps

1. ✅ Initialize native project structure (this guide)
2. ✅ Update package name in `android/app/build.gradle`
3. ✅ Download `google-services.json` from Firebase
4. ✅ Place it in `android/app/google-services.json`
5. ✅ Follow the rest of FIREBASE_SETUP.md

