'use client';

import { useSyncExternalStore } from 'react';

/** A failed write must override an older readable value, including in quota-limited tabs. */
export function preference<T extends string>(key: string, initial: T, valid: (input: unknown) => input is T) {
  const event = key + ':changed';
  let local: T | undefined;
  const subscribe = (update: () => void) => {
    const sync = (e: StorageEvent) => {
      if (e.key === key || e.key === null) {
        local = undefined;
        update();
      }
    };
    window.addEventListener('storage', sync);
    window.addEventListener(event, update);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener(event, update);
    };
  };
  function read(): T {
    if (local !== undefined) return local;
    try {
      const value = localStorage.getItem(key);
      if (valid(value)) return value;
    } catch {
      /* Blocked site storage */
    }
    return initial;
  }
  function write(next: T) {
    try {
      localStorage.setItem(key, next);
      local = undefined;
    } catch {
      local = next;
    }
    window.dispatchEvent(new Event(event));
  }
  return function usePreference() {
    return [useSyncExternalStore(subscribe, read, () => initial), write] as const;
  };
}
