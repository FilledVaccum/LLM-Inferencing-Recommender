import { LocalStorageManager, saveToStorage, loadFromStorage, removeFromStorage } from '@/utils/localStorage';

// Mock localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {};

  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => {
      store[key] = value.toString();
    },
    removeItem: (key: string) => {
      delete store[key];
    },
    clear: () => {
      store = {};
    },
    get length() {
      return Object.keys(store).length;
    },
    key: (index: number) => {
      const keys = Object.keys(store);
      return keys[index] || null;
    }
  };
})();

Object.defineProperty(window, 'localStorage', {
  value: localStorageMock
});

describe('LocalStorageManager', () => {
  beforeEach(() => {
    localStorageMock.clear();
  });

  describe('saveToStorage and loadFromStorage', () => {
    it('should save and load data correctly', () => {
      const testData = { name: 'test', value: 123 };
      const key = 'test-key';
      const version = '1.0';

      const saved = saveToStorage(key, testData, version);
      expect(saved).toBe(true);

      const loaded = loadFromStorage(key, version);
      expect(loaded).toEqual(testData);
    });

    it('should return null for non-existent keys', () => {
      const loaded = loadFromStorage('non-existent-key');
      expect(loaded).toBeNull();
    });

    it('should handle version mismatch', () => {
      const testData = { name: 'test' };
      const key = 'version-test';

      saveToStorage(key, testData, '1.0');
      const loaded = loadFromStorage(key, '2.0');
      expect(loaded).toBeNull();
    });

    it('should handle corrupted data gracefully', () => {
      const key = 'corrupted-key';
      localStorageMock.setItem(key, 'invalid-json');

      const loaded = loadFromStorage(key);
      expect(loaded).toBeNull();
      
      // Should have removed the corrupted data
      expect(localStorageMock.getItem(key)).toBeNull();
    });
  });

  describe('removeFromStorage', () => {
    it('should remove data correctly', () => {
      const testData = { name: 'test' };
      const key = 'remove-test';

      saveToStorage(key, testData);
      expect(loadFromStorage(key)).toEqual(testData);

      const removed = removeFromStorage(key);
      expect(removed).toBe(true);
      expect(loadFromStorage(key)).toBeNull();
    });
  });

  describe('LocalStorageManager singleton', () => {
    it('should return the same instance', () => {
      const instance1 = LocalStorageManager.getInstance();
      const instance2 = LocalStorageManager.getInstance();
      expect(instance1).toBe(instance2);
    });

    it('should check storage availability', () => {
      const manager = LocalStorageManager.getInstance();
      expect(manager.isStorageAvailable()).toBe(true);
    });

    it('should get storage info', () => {
      const manager = LocalStorageManager.getInstance();
      saveToStorage('info-test', { data: 'test' });
      
      const info = manager.getStorageInfo();
      expect(info.available).toBe(true);
      expect(info.keys).toContain('info-test');
      expect(info.used).toBeGreaterThan(0);
    });
  });
});