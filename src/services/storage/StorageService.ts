import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Storage Service - Handles all local storage operations
 * Provides a clean interface for storing and retrieving data offline
 */
class StorageService {
  private static readonly PREFIX = '@TripMatrix:';

  /**
   * Get a value from storage
   */
  async get<T>(key: string): Promise<T | null> {
    try {
      const value = await AsyncStorage.getItem(`${StorageService.PREFIX}${key}`);
      return value ? JSON.parse(value) : null;
    } catch (error) {
      console.error(`Error getting ${key} from storage:`, error);
      return null;
    }
  }

  /**
   * Set a value in storage
   */
  async set<T>(key: string, value: T): Promise<void> {
    try {
      await AsyncStorage.setItem(
        `${StorageService.PREFIX}${key}`,
        JSON.stringify(value)
      );
    } catch (error) {
      console.error(`Error setting ${key} in storage:`, error);
      throw error;
    }
  }

  /**
   * Remove a value from storage
   */
  async remove(key: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(`${StorageService.PREFIX}${key}`);
    } catch (error) {
      console.error(`Error removing ${key} from storage:`, error);
      throw error;
    }
  }

  /**
   * Get all keys matching a pattern
   */
  async getAllKeys(pattern?: string): Promise<string[]> {
    try {
      const allKeys = await AsyncStorage.getAllKeys();
      const prefixedKeys = allKeys.filter((key) =>
        key.startsWith(StorageService.PREFIX)
      );
      
      if (pattern) {
        return prefixedKeys
          .filter((key) => key.includes(pattern))
          .map((key) => key.replace(StorageService.PREFIX, ''));
      }
      
      return prefixedKeys.map((key) => key.replace(StorageService.PREFIX, ''));
    } catch (error) {
      console.error('Error getting all keys:', error);
      return [];
    }
  }

  /**
   * Clear all storage
   */
  async clear(): Promise<void> {
    try {
      const keys = await this.getAllKeys();
      if (keys.length > 0) {
        await AsyncStorage.multiRemove(
          keys.map((key) => `${StorageService.PREFIX}${key}`)
        );
      }
    } catch (error) {
      console.error('Error clearing storage:', error);
      throw error;
    }
  }

  /**
   * Remove multiple items
   */
  async multiRemove(keys: string[]): Promise<void> {
    try {
      await AsyncStorage.multiRemove(
        keys.map((key) => `${StorageService.PREFIX}${key}`)
      );
    } catch (error) {
      console.error('Error multi-removing from storage:', error);
      throw error;
    }
  }

  /**
   * Get multiple items at once
   */
  async multiGet<T>(keys: string[]): Promise<Array<[string, T | null]>> {
    try {
      const prefixedKeys = keys.map((key) => `${StorageService.PREFIX}${key}`);
      const items = await AsyncStorage.multiGet(prefixedKeys);
      return items.map(([key, value]) => [
        key.replace(StorageService.PREFIX, ''),
        value ? JSON.parse(value) : null,
      ]) as Array<[string, T | null]>;
    } catch (error) {
      console.error('Error multi-getting from storage:', error);
      return keys.map((key) => [key, null]);
    }
  }

  /**
   * Set multiple items at once
   */
  async multiSet(items: Array<[string, any]>): Promise<void> {
    try {
      const prefixedItems = items.map(([key, value]) => [
        `${StorageService.PREFIX}${key}`,
        JSON.stringify(value),
      ]);
      await AsyncStorage.multiSet(prefixedItems);
    } catch (error) {
      console.error('Error multi-setting in storage:', error);
      throw error;
    }
  }
}

export default new StorageService();

