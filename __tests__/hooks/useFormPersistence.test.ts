import { renderHook, act } from '@testing-library/react';
import { useFormPersistence } from '@/hooks/useFormPersistence';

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
    }
  };
})();

Object.defineProperty(window, 'localStorage', {
  value: localStorageMock
});

interface TestFormData {
  name: string;
  age: number;
}

const initialData: TestFormData = { name: '', age: 0 };

describe('useFormPersistence', () => {
  beforeEach(() => {
    localStorageMock.clear();
    jest.clearAllTimers();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  it('should initialize with correct values', () => {
    const { result } = renderHook(() =>
      useFormPersistence({
        key: 'test-form',
        version: '1.0',
        initialData
      })
    );

    expect(result.current.isStorageAvailable).toBe(true);
    expect(typeof result.current.loadFromStorage).toBe('function');
    expect(typeof result.current.saveToStorage).toBe('function');
    expect(typeof result.current.clearStorage).toBe('function');
  });

  it('should save and load data correctly', () => {
    const { result } = renderHook(() =>
      useFormPersistence({
        key: 'test-form',
        version: '1.0',
        initialData
      })
    );

    const testData: TestFormData = { name: 'John', age: 30 };

    // Save data
    act(() => {
      result.current.saveToStorage(testData);
    });

    // Fast-forward time to trigger debounced save
    act(() => {
      jest.advanceTimersByTime(600);
    });

    // Load data
    const loaded = result.current.loadFromStorage();
    expect(loaded).toEqual(testData);
  });

  it('should return null when no data exists', () => {
    const { result } = renderHook(() =>
      useFormPersistence({
        key: 'empty-form',
        version: '1.0',
        initialData
      })
    );

    const loaded = result.current.loadFromStorage();
    expect(loaded).toBeNull();
  });

  it('should clear storage correctly', () => {
    const { result } = renderHook(() =>
      useFormPersistence({
        key: 'clear-test',
        version: '1.0',
        initialData
      })
    );

    const testData: TestFormData = { name: 'Jane', age: 25 };

    // Save data
    act(() => {
      result.current.saveToStorage(testData);
      jest.advanceTimersByTime(600);
    });

    // Verify data exists
    expect(result.current.loadFromStorage()).toEqual(testData);

    // Clear storage
    act(() => {
      result.current.clearStorage();
    });

    // Verify data is cleared
    expect(result.current.loadFromStorage()).toBeNull();
  });

  it('should debounce saves correctly', () => {
    const { result } = renderHook(() =>
      useFormPersistence({
        key: 'debounce-test',
        version: '1.0',
        debounceMs: 1000,
        initialData
      })
    );

    const testData1: TestFormData = { name: 'First', age: 1 };
    const testData2: TestFormData = { name: 'Second', age: 2 };

    // Save first data
    act(() => {
      result.current.saveToStorage(testData1);
    });

    // Save second data before debounce completes
    act(() => {
      jest.advanceTimersByTime(500);
      result.current.saveToStorage(testData2);
    });

    // Complete debounce
    act(() => {
      jest.advanceTimersByTime(1000);
    });

    // Should have saved the second data (last one)
    const loaded = result.current.loadFromStorage();
    expect(loaded).toEqual(testData2);
  });
});