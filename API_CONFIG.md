# Backend API URL Configuration

## Where to Set the API URL

The backend API URL is configured in: **`src/config/api.ts`**

## Quick Setup

1. Open `src/config/api.ts`
2. Change the `API_URL` constant to your backend URL:

```typescript
const API_URL = 'https://your-backend-api.com'; // Your backend URL here
```

## Configuration Options

### Option 1: Direct Configuration (Simplest)

Edit `src/config/api.ts`:

```typescript
const API_URL = 'https://your-backend-api.com';
```

**Pros**: Simple, no additional setup  
**Cons**: Need to change code for different environments

### Option 2: Environment-Based (Development/Production)

Edit `src/config/api.ts`:

```typescript
const API_URL = __DEV__ 
  ? 'http://localhost:3001'              // Development
  : 'https://your-production-api.com';    // Production
```

**Pros**: Automatically uses different URLs for dev/prod  
**Cons**: Still requires code changes

### Option 3: Using react-native-config (Advanced)

If you want to use environment variables from `.env` files:

1. Install react-native-config:
   ```bash
   npm install react-native-config
   ```

2. Create `.env` file:
   ```
   API_URL=https://your-backend-api.com
   ```

3. Update `src/config/api.ts`:
   ```typescript
   import Config from 'react-native-config';
   const API_URL = Config.API_URL || 'http://localhost:3001';
   ```

4. Link native modules (if needed):
   ```bash
   cd ios && pod install && cd ..
   ```

**Pros**: No code changes needed, just update .env file  
**Cons**: Requires additional package and setup

## Current Configuration

The API URL is currently set in:
- **File**: `src/config/api.ts`
- **Default**: `http://localhost:3001`
- **Used by**: `src/services/api/ApiService.ts`

## Example Backend URLs

### Local Development
```typescript
const API_URL = 'http://localhost:3001';
// or for Android emulator:
const API_URL = 'http://10.0.2.2:3001';
// or for physical device (use your computer's IP):
const API_URL = 'http://192.168.1.100:3001';
```

### Production
```typescript
const API_URL = 'https://api.tripmatrix.com';
// or
const API_URL = 'https://tripmatrix-backend.railway.app';
```

### Staging
```typescript
const API_URL = 'https://staging-api.tripmatrix.com';
```

## Android Emulator Note

If you're running the backend on your local machine and testing on Android emulator, use:
```typescript
const API_URL = 'http://10.0.2.2:3001'; // Android emulator special IP
```

For iOS Simulator, `localhost` works fine:
```typescript
const API_URL = 'http://localhost:3001';
```

## Physical Device Note

If testing on a physical device, use your computer's local IP address:
1. Find your computer's IP:
   - Windows: `ipconfig` (look for IPv4 Address)
   - Mac/Linux: `ifconfig` or `ip addr`
2. Use that IP in the URL:
   ```typescript
   const API_URL = 'http://192.168.1.100:3001'; // Your computer's IP
   ```

## Verify Configuration

After setting the API URL:

1. Check that `src/config/api.ts` has the correct URL
2. The ApiService will automatically use it
3. Test by making an API call in the app

## Troubleshooting

### "Network request failed"
- Check that the API URL is correct
- Verify the backend server is running
- For Android emulator, use `10.0.2.2` instead of `localhost`
- For physical device, use your computer's IP address

### "Connection refused"
- Backend server might not be running
- Check the port number matches
- Verify firewall isn't blocking the connection

### "CORS errors" (if testing in browser)
- This shouldn't affect React Native, but if you see CORS errors, check backend CORS settings

## Next Steps

1. ✅ Set your API URL in `src/config/api.ts`
2. ✅ Make sure your backend server is running
3. ✅ Test the connection by using the app

