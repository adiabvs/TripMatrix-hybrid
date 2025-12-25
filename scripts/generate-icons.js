/**
 * Icon Generation Script for TripMatrix
 * 
 * This script generates all required app icon sizes for Android and iOS
 * from a source 1024x1024 or 512x512 icon image.
 * 
 * Usage: node scripts/generate-icons.js
 * 
 * Requirements:
 * - Source icon at assets/icon/icon.png (1024x1024 or 512x512)
 * - sharp package installed (npm install --save-dev sharp)
 */

const fs = require('fs');
const path = require('path');

// Check if sharp is available
let sharp;
try {
  sharp = require('sharp');
} catch (e) {
  console.error('❌ Error: sharp package is not installed.');
  console.error('   Please install it by running: npm install --save-dev sharp');
  process.exit(1);
}

// Try tripmatrix.png first, then fall back to icon.png
const possiblePaths = [
  path.join(__dirname, '../assets/icon/tripmatrix.png'),
  path.join(__dirname, '../assets/icon/icon.png'),
];
const sourceIconPath = possiblePaths.find(p => fs.existsSync(p)) || possiblePaths[0];
const androidResPath = path.join(__dirname, '../android/app/src/main/res');
const iosAssetsPath = path.join(__dirname, '../ios/TempRNProject/Images.xcassets/AppIcon.appiconset');

// Android icon sizes (in pixels)
const androidSizes = {
  'mipmap-mdpi': 48,
  'mipmap-hdpi': 72,
  'mipmap-xhdpi': 96,
  'mipmap-xxhdpi': 144,
  'mipmap-xxxhdpi': 192,
};

// iOS icon sizes (in pixels) - based on Contents.json
const iosSizes = [
  { size: 20, scale: 2, filename: 'icon-20@2x.png' },      // 40x40
  { size: 20, scale: 3, filename: 'icon-20@3x.png' },      // 60x60
  { size: 29, scale: 2, filename: 'icon-29@2x.png' },     // 58x58
  { size: 29, scale: 3, filename: 'icon-29@3x.png' },      // 87x87
  { size: 40, scale: 2, filename: 'icon-40@2x.png' },      // 80x80
  { size: 40, scale: 3, filename: 'icon-40@3x.png' },       // 120x120
  { size: 60, scale: 2, filename: 'icon-60@2x.png' },      // 120x120
  { size: 60, scale: 3, filename: 'icon-60@3x.png' },      // 180x180
  { size: 1024, scale: 1, filename: 'icon-1024.png' },    // 1024x1024 (App Store)
];

async function generateIcons() {
  console.log('🎨 Starting icon generation...\n');

  // Check if source icon exists
  if (!fs.existsSync(sourceIconPath)) {
    console.error(`❌ Error: Source icon not found.`);
    console.error('   Please place your icon image (1024x1024 or 512x512 PNG) at:');
    console.error('   - assets/icon/tripmatrix.png');
    console.error('   - or assets/icon/icon.png');
    process.exit(1);
  }
  
  console.log(`📸 Using source icon: ${path.basename(sourceIconPath)}\n`);

  try {
    // Generate Android icons
    console.log('📱 Generating Android icons...');
    for (const [folder, size] of Object.entries(androidSizes)) {
      const folderPath = path.join(androidResPath, folder);

      // Create directory if it doesn't exist
      if (!fs.existsSync(folderPath)) {
        fs.mkdirSync(folderPath, { recursive: true });
      }

      // Generate square icon
      await sharp(sourceIconPath)
        .resize(size, size, { fit: 'cover' })
        .png()
        .toFile(path.join(folderPath, 'ic_launcher.png'));

      // Generate round icon (same as square - Android expects both in same directory)
      await sharp(sourceIconPath)
        .resize(size, size, { fit: 'cover' })
        .png()
        .toFile(path.join(folderPath, 'ic_launcher_round.png'));

      console.log(`   ✓ Generated ${folder} (${size}x${size})`);
    }

    // Generate iOS icons
    console.log('\n🍎 Generating iOS icons...');
    if (!fs.existsSync(iosAssetsPath)) {
      fs.mkdirSync(iosAssetsPath, { recursive: true });
    }

    for (const iconConfig of iosSizes) {
      const pixelSize = iconConfig.size * iconConfig.scale;
      const outputPath = path.join(iosAssetsPath, iconConfig.filename);

      await sharp(sourceIconPath)
        .resize(pixelSize, pixelSize, { fit: 'cover' })
        .png()
        .toFile(outputPath);

      console.log(`   ✓ Generated ${iconConfig.filename} (${pixelSize}x${pixelSize})`);
    }

    // Update iOS Contents.json with filenames
    const contentsJsonPath = path.join(iosAssetsPath, 'Contents.json');
    const contentsJson = {
      images: [
        { idiom: 'iphone', scale: '2x', size: '20x20', filename: 'icon-20@2x.png' },
        { idiom: 'iphone', scale: '3x', size: '20x20', filename: 'icon-20@3x.png' },
        { idiom: 'iphone', scale: '2x', size: '29x29', filename: 'icon-29@2x.png' },
        { idiom: 'iphone', scale: '3x', size: '29x29', filename: 'icon-29@3x.png' },
        { idiom: 'iphone', scale: '2x', size: '40x40', filename: 'icon-40@2x.png' },
        { idiom: 'iphone', scale: '3x', size: '40x40', filename: 'icon-40@3x.png' },
        { idiom: 'iphone', scale: '2x', size: '60x60', filename: 'icon-60@2x.png' },
        { idiom: 'iphone', scale: '3x', size: '60x60', filename: 'icon-60@3x.png' },
        { idiom: 'ios-marketing', scale: '1x', size: '1024x1024', filename: 'icon-1024.png' },
      ],
      info: {
        author: 'xcode',
        version: 1,
      },
    };

    fs.writeFileSync(contentsJsonPath, JSON.stringify(contentsJson, null, 2));
    console.log('   ✓ Updated Contents.json');

    console.log('\n✅ Icon generation complete!');
    console.log('\n📝 Next steps:');
    console.log('   1. Rebuild your app: npm run android or npm run ios');
    console.log('   2. The new icons will be used in the next build');

  } catch (error) {
    console.error('❌ Error generating icons:', error.message);
    process.exit(1);
  }
}

generateIcons();

