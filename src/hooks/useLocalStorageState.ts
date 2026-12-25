import { useState, useEffect, type Dispatch, type SetStateAction } from 'react';

export function useLocalStorageState<T>(
  key: string,
  defaultValue: T,
  validator?: (value: unknown) => value is T
): [T, Dispatch<SetStateAction<T>>] {
  const [state, setState] = useState<T>(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) {
        return defaultValue;
      }
      const parsed: unknown = JSON.parse(raw);
      if (validator && !validator(parsed)) {
        return defaultValue;
      }
      return parsed as T;
    } catch {
      return defaultValue;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(state));
    } catch {
      // Ignore storage quota or privacy-mode errors gracefully
    }
  }, [key, state]);

  // Keep multiple open tabs (e.g., storefront and /admin) synchronized in real time
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== key) return;
      try {
        if (!event.newValue) {
          setState(defaultValue);
          return;
        }
        const parsed: unknown = JSON.parse(event.newValue);
        if (validator && !validator(parsed)) return;
        setState(parsed as T);
      } catch {
        // Ignore malformed external updates
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [key]);

  return [state, setState];
}
