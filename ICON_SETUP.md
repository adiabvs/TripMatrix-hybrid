# App Icon Setup for TripMatrix

## Quick Setup (Recommended)

### Step 1: Place Your Icon

1. Save your app icon image (1024x1024 or 512x512 PNG) as `assets/icon/icon.png`
2. The icon should be a square image with your TripMatrix design

### Step 2: Generate All Icon Sizes

1. Install the required dependency (if not already installed):
   ```bash
   npm install --save-dev sharp
   ```

2. Run the icon generation script:
   ```bash
   npm run generate-icons
   ```

This will automatically generate all required icon sizes for both Android and iOS platforms.

### Step 3: Rebuild Your App

After generating icons, rebuild your app:
```bash
npm run android
# or
npm run ios
```

## Alternative Methods

### Option 1: Use Android Asset Studio (Manual)

1. Go to: https://romannurik.github.io/AndroidAssetStudio/icons-launcher.html
2. Upload your 512x512 or 1024x1024 icon image
3. Download the generated icon pack
4. Extract and copy the `res` folder contents to `android/app/src/main/res/`

**Note:** This only generates Android icons. You'll still need to manually create iOS icons.

### Option 2: Manual Icon Creation

Create icon files in these sizes:
- `mipmap-mdpi`: 48x48px → `ic_launcher.png`
- `mipmap-hdpi`: 72x72px → `ic_launcher.png`
- `mipmap-xhdpi`: 96x96px → `ic_launcher.png`
- `mipmap-xxhdpi`: 144x144px → `ic_launcher.png`
- `mipmap-xxxhdpi`: 192x192px → `ic_launcher.png`

Also create round versions:
- `mipmap-*-round`: Same sizes → `ic_launcher_round.png`

For iOS, you'll need to create icons in various sizes and update `ios/TempRNProject/Images.xcassets/AppIcon.appiconset/Contents.json`.

## Icon Requirements

- **Format**: PNG (preferred) or JPG
- **Size**: 1024x1024 pixels (recommended) or at least 512x512 pixels
- **Design**: Square image, will be automatically resized and cropped

## Icon Design Suggestions

- Use a map pin or location icon
- Include "TripMatrix" branding
- Use vibrant colors that stand out
- Keep it simple and recognizable at small sizes
- Ensure important elements are centered (corners may be cropped on some devices)


