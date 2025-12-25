# App Icon Source

Place your source app icon image here.

## Requirements:
- **Format**: PNG (preferred) or JPG
- **Size**: 1024x1024 pixels (recommended) or at least 512x512 pixels
- **Name**: `icon.png` or `icon.jpg`

## Next Steps:

After placing your icon file here, run the icon generation script:

```bash
npm run generate-icons
```

This will automatically generate all required icon sizes for both Android and iOS.

## Manual Alternative:

If you prefer to use an online tool:
1. Go to https://romannurik.github.io/AndroidAssetStudio/icons-launcher.html
2. Upload your icon image
3. Download the generated icon pack
4. Extract and copy the `res` folder contents to `android/app/src/main/res/`

