# Installing App on Your Device

## ✅ Build Successful!

The app was built successfully! The APK is ready at:
`android/app/build/outputs/apk/debug/app-debug.apk`

## ⚠️ Installation Blocked by Device

The error `INSTALL_FAILED_USER_RESTRICTED: Install canceled by user` means your device is blocking the installation.

## Solution: Enable Installation on Your Device

### Option 1: Allow Installation from USB (Recommended)

1. **On your Android device:**
   - Go to **Settings** → **Security** (or **Privacy**)
   - Enable **"Install via USB"** or **"USB Debugging (Security settings)"**
   - Some devices: **Settings** → **Developer options** → Enable **"Install via USB"**

2. **Accept the installation prompt:**
   - When you run `npm run android`, your device will show a prompt
   - Tap **"Install"** or **"Allow"** on the device screen

### Option 2: Install APK Manually

1. **Copy APK to device:**
   ```bash
   # The APK is at:
   android/app/build/outputs/apk/debug/app-debug.apk
   ```
   - Copy this file to your device (via USB file transfer or cloud)
   - Or use: `adb install android/app/build/outputs/apk/debug/app-debug.apk`

2. **On your device:**
   - Open **File Manager**
   - Navigate to the APK file
   - Tap it to install
   - If prompted, enable **"Install from Unknown Sources"** for your file manager

### Option 3: Use ADB Install Command

```bash
# Make sure device is connected
adb devices

# Install the APK
adb install android/app/build/outputs/apk/debug/app-debug.apk
```

If you get "INSTALL_FAILED_USER_RESTRICTED", you need to:
- Enable "Install via USB" in device settings
- Or accept the installation prompt on your device screen

## Quick Steps

1. ✅ **Build is complete** - APK is ready
2. ⚠️ **Enable installation on device:**
   - Settings → Security → Enable "Install via USB"
   - Or Settings → Developer options → Enable "Install via USB"
3. 🔄 **Try again:**
   ```bash
   npm run android
   ```
4. 📱 **Accept prompt on device** when it appears

## Alternative: Manual Install

If automatic install doesn't work:

```bash
# Install via ADB
$env:PATH += ";$env:LOCALAPPDATA\Android\Sdk\platform-tools"
adb install android/app/build/outputs/apk/debug/app-debug.apk
```

## After Installation

Once installed, the app will:
- Connect to Metro bundler automatically
- Show "TripMatrix" app icon
- Work offline with automatic sync when online

## Troubleshooting

### "Install canceled by user"
→ Enable "Install via USB" in device settings

### "Device unauthorized"
→ Accept USB debugging authorization on device

### "APK not installing"
→ Check if you have enough storage space on device

### App crashes on launch
→ Make sure Metro bundler is running: `npm start`



