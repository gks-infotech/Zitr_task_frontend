import { useEffect, useRef, useState, type DependencyList, type Dispatch, type SetStateAction } from 'react';

const PREFIX = 'zitr_filters:';

const read = <T,>(key: string, fallback: T): T => {
  try {
    const raw = sessionStorage.getItem(PREFIX + key);
    if (raw === null) return fallback;
    const parsed = JSON.parse(raw);
    if (fallback && typeof fallback === 'object' && !Array.isArray(fallback) && parsed && typeof parsed === 'object') {
      return { ...fallback, ...parsed };
    }
    return parsed as T;
  } catch {
    return fallback;
  }
};

/**
 * useState that survives unmounts (opening an item, switching pages) for the
 * rest of the browser tab session. Cleared on logout via clearPersistedFilters.
 * `override` (e.g. a ?filter= deep link) takes precedence over the stored value.
 */
export function usePersistentState<T>(key: string, initial: T, override?: T): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => (override !== undefined ? override : read(key, initial)));

  useEffect(() => {
    try {
      sessionStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch {
      /* storage full or unavailable — keep in-memory state */
    }
  }, [key, value]);

  return [value, setValue];
}

/**
 * useEffect that only fires when deps actually change after mount, so restored
 * state (e.g. the page number) is not reset. Comparing against the previous deps
 * keeps StrictMode's double-invoked mount effects from firing it.
 */
export function useUpdateEffect(effect: () => void, deps: DependencyList) {
  const prev = useRef<DependencyList | null>(null);
  useEffect(() => {
    const before = prev.current;
    prev.current = deps;
    if (before === null || before.every((d, i) => Object.is(d, deps[i]))) return;
    effect();
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
}

export function clearPersistedFilters() {
  try {
    Object.keys(sessionStorage)
      .filter((k) => k.startsWith(PREFIX))
      .forEach((k) => sessionStorage.removeItem(k));
  } catch {
    /* ignore */
  }
}
