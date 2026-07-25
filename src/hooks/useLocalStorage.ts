import { useCallback, useEffect, useState } from 'react';
import { loadJSON, saveJSON } from '../lib/storage';

export function useLocalStorage<T>(key: string, defaultValue: T) {
  const [value, setValue] = useState<T>(() => loadJSON<T>(key, defaultValue));

  useEffect(() => {
    saveJSON(key, value);
  }, [key, value]);

  const reset = useCallback(() => setValue(defaultValue), [defaultValue]);

  return [value, setValue, reset] as const;
}
