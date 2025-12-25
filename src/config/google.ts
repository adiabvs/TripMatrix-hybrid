/**
 * Google Sign-In Configuration
 * 
 * IMPORTANT: You need to create a Web OAuth Client ID in Google Cloud Console
 * 
 * Steps:
 * 1. Go to: https://console.cloud.google.com/apis/credentials?project=tripmatrix-auth
 * 2. Click "+ CREATE CREDENTIALS" → "OAuth client ID"
 * 3. Application type: "Web application"
 * 4. Name: "TripMatrix Web"
 * 5. Click "CREATE"
 * 6. Copy the Client ID and paste it below
 * 
 * The Android client ID from google-services.json is NOT the same as Web Client ID!
 */

// TODO: Replace with your Web Client ID from Google Cloud Console
// Get it from: Google Cloud Console → APIs & Services → Credentials → OAuth 2.0 Client IDs → Web client
export const GOOGLE_WEB_CLIENT_ID = '167259579152-dsm4tpcpafeud1834bomvvd7fbo9fnda.apps.googleusercontent.com';

// If empty, Google Sign-In will not work. You MUST create a Web OAuth Client ID.
