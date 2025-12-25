/**
 * API Configuration
 * 
 * Set your backend API URL here or use environment variables
 */

// Option 1: Direct configuration (recommended for development)
const API_URL = 'https://tripmatrixbackend-production.up.railway.app'; // Change this to your backend URL

// Option 2: Use environment variable (requires react-native-config)
// const API_URL = process.env.API_URL || 'http://localhost:3001';

// Option 3: Different URLs for development/production
// const API_URL = __DEV__ 
//   ? 'http://localhost:3001'  // Development
//   : 'https://your-production-api.com'; // Production

export default API_URL;

