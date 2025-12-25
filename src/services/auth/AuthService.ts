import auth from '@react-native-firebase/auth';
import firestore from '@react-native-firebase/firestore';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import type { User } from '@types';
import ApiService from '../api/ApiService';
import StorageService from '../storage/StorageService';
import { GOOGLE_WEB_CLIENT_ID } from '@config/google';

/**
 * Auth Service - Handles authentication with Firebase
 */
class AuthService {
  /**
   * Sign in with Google
   */
  async signInWithGoogle(): Promise<User> {
    try {
      if (!GOOGLE_WEB_CLIENT_ID) {
        throw new Error('GOOGLE_WEB_CLIENT_ID is not configured. Please set it in src/config/google.ts');
      }

      // Configure Google Sign-In (only once, can be called multiple times safely)
      GoogleSignin.configure({
        webClientId: GOOGLE_WEB_CLIENT_ID,
        offlineAccess: true,
      });

      // Check if device has Google Play Services
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      
      // Sign in
      await GoogleSignin.signIn();
      const { idToken } = await GoogleSignin.getTokens();
      
      if (!idToken) {
        throw new Error('Failed to get ID token from Google Sign-In');
      }
      
      const googleCredential = auth.GoogleAuthProvider.credential(idToken);
      const userCredential = await auth().signInWithCredential(googleCredential);
      
      return await this.getOrCreateUser(userCredential.user);
    } catch (error) {
      console.error('Google sign in error:', error);
      throw error;
    }
  }

  /**
   * Sign out
   */
  async signOut(): Promise<void> {
    try {
      await auth().signOut();
      ApiService.setToken(null);
      await StorageService.remove('user');
    } catch (error) {
      console.error('Sign out error:', error);
      throw error;
    }
  }

  /**
   * Get current user
   */
  async getCurrentUser(): Promise<User | null> {
    const firebaseUser = auth().currentUser;
    if (!firebaseUser) {
      return null;
    }

    // Try to get from cache first
    const cachedUser = await StorageService.get<User>('user');
    if (cachedUser && cachedUser.uid === firebaseUser.uid) {
      return cachedUser;
    }

    // Fetch from Firestore
    return await this.getOrCreateUser(firebaseUser);
  }

  /**
   * Get or create user document
   */
  private async getOrCreateUser(firebaseUser: any): Promise<User> {
    const userDocRef = firestore().collection('users').doc(firebaseUser.uid);
    const userDoc = await userDocRef.get();

    let user: User;

    if (userDoc.exists) {
      const data = userDoc.data();
      user = {
        uid: firebaseUser.uid,
        name: data?.name || firebaseUser.displayName || '',
        email: data?.email || firebaseUser.email || '',
        photoUrl: data?.photoUrl || firebaseUser.photoURL || '',
        country: data?.country,
        defaultCurrency: data?.defaultCurrency,
        createdAt: data?.createdAt?.toDate() || new Date(),
      };
    } else {
      // Create new user
      user = {
        uid: firebaseUser.uid,
        name: firebaseUser.displayName || '',
        email: firebaseUser.email || '',
        photoUrl: firebaseUser.photoURL || '',
        createdAt: new Date(),
      };
      await userDocRef.set(user);
    }

    // Cache user
    await StorageService.set('user', user);

    // Set token for API service
    const token = await firebaseUser.getIdToken();
    ApiService.setToken(token);

    return user;
  }

  /**
   * Get ID token
   */
  async getIdToken(): Promise<string | null> {
    const firebaseUser = auth().currentUser;
    if (!firebaseUser) {
      return null;
    }
    return await firebaseUser.getIdToken();
  }

  /**
   * Listen to auth state changes
   */
  onAuthStateChanged(
    callback: (user: User | null) => void
  ): () => void {
    return auth().onAuthStateChanged(async (firebaseUser) => {
      if (firebaseUser) {
        const user = await this.getOrCreateUser(firebaseUser);
        callback(user);
      } else {
        callback(null);
      }
    });
  }
}

export default new AuthService();

