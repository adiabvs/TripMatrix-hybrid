# PowerShell script to initialize React Native native project structure
# Run this script from the project root directory

Write-Host "Initializing React Native native project structure..." -ForegroundColor Green

# Create a temporary directory outside the project
$tempDir = "$env:TEMP\TempRNProject"
$projectDir = Get-Location

Write-Host "Creating temporary React Native project..." -ForegroundColor Yellow

# Create temp project in temp directory
Set-Location $env:TEMP
npx @react-native-community/cli@latest init TempRNProject --version 0.73.2 --skip-install

if (Test-Path "$tempDir\android") {
    Write-Host "Copying android folder..." -ForegroundColor Yellow
    Copy-Item -Path "$tempDir\android" -Destination "$projectDir\android" -Recurse -Force
    
    Write-Host "Android folder copied successfully!" -ForegroundColor Green
} else {
    Write-Host "Error: android folder not found in temp project" -ForegroundColor Red
    exit 1
}

if (Test-Path "$tempDir\ios") {
    Write-Host "Copying ios folder..." -ForegroundColor Yellow
    Copy-Item -Path "$tempDir\ios" -Destination "$projectDir\ios" -Recurse -Force
    
    Write-Host "iOS folder copied successfully!" -ForegroundColor Green
}

# Clean up
Write-Host "Cleaning up temporary files..." -ForegroundColor Yellow
Remove-Item -Path $tempDir -Recurse -Force -ErrorAction SilentlyContinue

Set-Location $projectDir

Write-Host "`n✅ Native project structure initialized!" -ForegroundColor Green
Write-Host "`nNext steps:" -ForegroundColor Yellow
Write-Host "1. Update package name in android/app/build.gradle (applicationId)" -ForegroundColor Cyan
Write-Host "2. Follow FIREBASE_SETUP.md to download google-services.json" -ForegroundColor Cyan
Write-Host "3. Place google-services.json in android/app/" -ForegroundColor Cyan

