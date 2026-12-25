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

  return [state, setState];
}
