# Install App on Your Connected Device

## ✅ Build Status: SUCCESS!

The app was built successfully! The APK is ready.

## ⚠️ Installation Issue: Device Blocking Installation

Your device is blocking the installation with: `INSTALL_FAILED_USER_RESTRICTED`

## Solution: Enable Installation on Your Device

### Step 1: Enable "Install via USB" on Your Device

**On your Android device:**

1. Go to **Settings**
2. Find **"Security"** or **"Privacy"** or **"Developer options"**
3. Look for **"Install via USB"** or **"USB installation"**
4. **Enable it**

**Alternative path (varies by device):**
- Settings → Developer options → Install via USB
- Settings → Security → Unknown sources → Enable for USB
- Settings → Apps → Special access → Install unknown apps → Enable for USB

### Step 2: Accept Installation Prompt

When you run the install command, your device will show a prompt asking to allow installation. **Tap "Allow" or "Install"** on your device screen.

### Step 3: Try Installing Again

After enabling "Install via USB", run:

```bash
npm run android
```

Or manually install:

```bash
# Add ADB to PATH
$env:PATH += ";$env:LOCALAPPDATA\Android\Sdk\platform-tools"

# Install APK
adb install android/app/build/outputs/apk/debug/app-debug.apk
```

## Alternative: Manual APK Installation

If automatic installation doesn't work:

1. **Copy APK to device:**
   - Location: `android/app/build/outputs/apk/debug/app-debug.apk`
   - Copy this file to your device (via USB file transfer, email, or cloud storage)

2. **On your device:**
   - Open **File Manager**
   - Navigate to the APK file
   - Tap it to install
   - If prompted, enable **"Install from Unknown Sources"** for your file manager

## After Installation

Once installed:
1. The app will appear as "TripMatrix" on your device
2. Make sure Metro bundler is running: `npm start` (in a separate terminal)
3. Open the app - it will connect to Metro bundler automatically
4. The app will work offline and sync when online!

## Quick Checklist

- [ ] Enable "Install via USB" in device settings
- [ ] Accept installation prompt on device (if appears)
- [ ] Run `npm run android` again
- [ ] Or manually install APK from `android/app/build/outputs/apk/debug/app-debug.apk`

## Device Detected

Your device is connected: **G6LF9565DEO7IJX8**

The build completed successfully - you just need to allow installation on your device!



