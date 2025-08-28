import { useCallback, useEffect, useRef } from 'react';
import { saveToStorage, loadFromStorage, removeFromStorage } from '@/utils/localStorage';

interface UseFormPersistenceOptions<T> {
  key: string;
  version?: string;
  debounceMs?: number;
  initialData: T;
}

interface UseFormPersistenceReturn<T> {
  loadFromStorage: () => T | null;
  saveToStorage: (data: T) => void;
  clearStorage: () => void;
  isStorageAvailable: boolean;
}

export function useFormPersistence<T>({
  key,
  version = '1.0',
  debounceMs = 500,
  initialData
}: UseFormPersistenceOptions<T>): UseFormPersistenceReturn<T> {
  const debounceRef = useRef<NodeJS.Timeout | null>(null);
  const isStorageAvailable = typeof window !== 'undefined' && 'localStorage' in window;

  const loadFromStorageCallback = useCallback((): T | null => {
    if (!isStorageAvailable) {
      return null;
    }

    const savedData = loadFromStorage<T>(key, version);
    return savedData ? { ...initialData, ...savedData } : null;
  }, [key, version, initialData, isStorageAvailable]);

  const saveToStorageCallback = useCallback((data: T): void => {
    if (!isStorageAvailable) {
      return;
    }

    // Clear existing debounce
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    // Set new debounced save
    debounceRef.current = setTimeout(() => {
      saveToStorage(key, data, version);
    }, debounceMs);
  }, [key, version, debounceMs, isStorageAvailable]);

  const clearStorageCallback = useCallback((): void => {
    if (!isStorageAvailable) {
      return;
    }

    // Clear any pending saves
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    removeFromStorage(key);
  }, [key, isStorageAvailable]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, []);

  return {
    loadFromStorage: loadFromStorageCallback,
    saveToStorage: saveToStorageCallback,
    clearStorage: clearStorageCallback,
    isStorageAvailable
  };
}