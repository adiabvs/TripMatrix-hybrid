# Running the Android App

## Important Note: This is React Native CLI, NOT Expo

This project uses **React Native CLI**, not Expo. The commands are different.

## Prerequisites

1. ✅ Android Studio installed
2. ✅ Android SDK installed
3. ✅ Java JDK installed
4. ✅ Android emulator or physical device connected

## Step 1: Start Android Emulator

**Option A: From Android Studio**
1. Open Android Studio
2. Click "Device Manager" (or Tools → Device Manager)
3. Click the ▶️ play button next to an emulator
4. Wait for emulator to boot

**Option B: From Command Line**
```bash
# List available emulators
emulator -list-avds

# Start an emulator (replace with your AVD name)
emulator -avd Pixel_5_API_33
```

**Option C: Connect Physical Device**
1. Enable Developer Options on your Android phone
2. Enable USB Debugging
3. Connect via USB
4. Verify: `adb devices` (should show your device)

## Step 2: Start Metro Bundler

In one terminal:
```bash
npm start
```

Or if already running, just keep it running.

## Step 3: Run Android App

In another terminal:
```bash
npm run android
```

## Troubleshooting

### "No emulators found"

**Solution**: Start an emulator first (see Step 1)

### "adb is not recognized"

**Solution**: Add Android SDK platform-tools to PATH:
- Windows: Add `C:\Users\YourName\AppData\Local\Android\Sdk\platform-tools` to PATH
- Or use Android Studio's terminal (it has adb in PATH)

### Build Errors / Kotlin Errors

**Solution**: Clean and rebuild:
```bash
cd android
./gradlew clean
cd ..
npm run android
```

### "Failed to launch emulator"

**Solution**: 
1. Open Android Studio
2. Start emulator manually from Device Manager
3. Then run `npm run android`

### Port 8081 already in use

**Solution**: Kill the process or use a different port:
```bash
# Kill Metro bundler
npx react-native start --port 8082

# Then in another terminal
npm run android
```

### Build takes too long (first time)

**Solution**: This is normal! First build downloads Gradle and dependencies. Subsequent builds are faster.

## Quick Commands

```bash
# Start Metro bundler
npm start

# Run Android (in another terminal)
npm run android

# Clean build
cd android && ./gradlew clean && cd ..

# Check connected devices
adb devices
```

## Alternative: Use Android Studio

1. Open Android Studio
2. File → Open → Select `android` folder
3. Wait for Gradle sync
4. Click Run button (▶️) or press Shift+F10

## Notes

- First build can take 5-10 minutes (downloading dependencies)
- Make sure emulator is fully booted before running
- Keep Metro bundler running while developing
- Hot reload works automatically when you save files

