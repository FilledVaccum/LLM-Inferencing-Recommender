/**
 * Utility functions for localStorage management with error handling
 */

export interface StorageData<T = unknown> {
  version: string;
  data: T;
  timestamp: number;
}

export class LocalStorageManager {
  private static instance: LocalStorageManager;
  private isAvailable: boolean;

  private constructor() {
    this.isAvailable = this.checkAvailability();
  }

  public static getInstance(): LocalStorageManager {
    if (!LocalStorageManager.instance) {
      LocalStorageManager.instance = new LocalStorageManager();
    }
    return LocalStorageManager.instance;
  }

  private checkAvailability(): boolean {
    try {
      const testKey = '__localStorage_test__';
      localStorage.setItem(testKey, 'test');
      localStorage.removeItem(testKey);
      return true;
    } catch {
      return false;
    }
  }

  public isStorageAvailable(): boolean {
    return this.isAvailable;
  }

  public setItem<T>(key: string, data: T, version: string = '1.0'): boolean {
    if (!this.isAvailable) {
      console.warn('localStorage is not available');
      return false;
    }

    try {
      const storageData: StorageData<T> = {
        version,
        data,
        timestamp: Date.now()
      };
      
      localStorage.setItem(key, JSON.stringify(storageData));
      return true;
    } catch (error) {
      console.warn(`Failed to save data to localStorage for key "${key}":`, error);
      
      // Try to handle quota exceeded error
      if (error instanceof Error && error.name === 'QuotaExceededError') {
        this.handleQuotaExceeded(key);
      }
      
      return false;
    }
  }

  public getItem<T>(key: string, expectedVersion?: string): T | null {
    if (!this.isAvailable) {
      return null;
    }

    try {
      const item = localStorage.getItem(key);
      if (!item) {
        return null;
      }

      const storageData: StorageData<T> = JSON.parse(item);
      
      // Check version compatibility if specified
      if (expectedVersion && storageData.version !== expectedVersion) {
        console.warn(`Version mismatch for key "${key}". Expected: ${expectedVersion}, Found: ${storageData.version}`);
        this.removeItem(key); // Remove incompatible data
        return null;
      }

      return storageData.data;
    } catch (error) {
      console.warn(`Failed to retrieve data from localStorage for key "${key}":`, error);
      
      // Remove corrupted data
      this.removeItem(key);
      return null;
    }
  }

  public removeItem(key: string): boolean {
    if (!this.isAvailable) {
      return false;
    }

    try {
      localStorage.removeItem(key);
      return true;
    } catch (error) {
      console.warn(`Failed to remove item from localStorage for key "${key}":`, error);
      return false;
    }
  }

  public clear(): boolean {
    if (!this.isAvailable) {
      return false;
    }

    try {
      localStorage.clear();
      return true;
    } catch (error) {
      console.warn('Failed to clear localStorage:', error);
      return false;
    }
  }

  public getStorageInfo(): { used: number; available: boolean; keys: string[] } {
    if (!this.isAvailable) {
      return { used: 0, available: false, keys: [] };
    }

    try {
      let used = 0;
      const keys: string[] = [];
      
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key) {
          keys.push(key);
          const value = localStorage.getItem(key);
          if (value) {
            used += key.length + value.length;
          }
        }
      }

      return { used, available: true, keys };
    } catch (error) {
      console.warn('Failed to get storage info:', error);
      return { used: 0, available: false, keys: [] };
    }
  }

  private handleQuotaExceeded(currentKey: string): void {
    console.warn('localStorage quota exceeded, attempting to free space...');
    
    try {
      // Get all items with timestamps
      const items: Array<{ key: string; timestamp: number }> = [];
      
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key !== currentKey) {
          try {
            const item = localStorage.getItem(key);
            if (item) {
              const parsed: StorageData = JSON.parse(item);
              items.push({ key, timestamp: parsed.timestamp || 0 });
            }
          } catch {
            // Remove corrupted items
            localStorage.removeItem(key);
          }
        }
      }

      // Sort by timestamp (oldest first) and remove oldest items
      items.sort((a, b) => a.timestamp - b.timestamp);
      
      // Remove oldest 25% of items
      const itemsToRemove = Math.ceil(items.length * 0.25);
      for (let i = 0; i < itemsToRemove && i < items.length; i++) {
        localStorage.removeItem(items[i].key);
      }
      
      console.log(`Removed ${itemsToRemove} old items from localStorage`);
    } catch (error) {
      console.warn('Failed to handle quota exceeded error:', error);
    }
  }
}

// Export singleton instance
export const storageManager = LocalStorageManager.getInstance();

// Convenience functions
export const saveToStorage = <T>(key: string, data: T, version?: string): boolean => {
  return storageManager.setItem(key, data, version);
};

export const loadFromStorage = <T>(key: string, expectedVersion?: string): T | null => {
  return storageManager.getItem<T>(key, expectedVersion);
};

export const removeFromStorage = (key: string): boolean => {
  return storageManager.removeItem(key);
};

export const clearStorage = (): boolean => {
  return storageManager.clear();
};