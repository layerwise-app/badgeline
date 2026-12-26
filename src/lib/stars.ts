import { useSyncExternalStore } from 'react';

// Starred sessions stay in this browser until they move into a registration.
const KEY = 'ferment.stars';
const EMPTY: string[] = [];
const listeners = new Set<() => void>();
let current: string[] | null = null;

function read(): string[] {
  if (current) return current;
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    current = Array.isArray(value)
      ? value.filter((v): v is string => typeof v === 'string')
      : EMPTY;
  } catch {
    current = EMPTY;
  }
  return current;
}

function write(next: string[]) {
  current = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Private windows may refuse. The stars then last as long as the page.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  const other = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    current = null;
    listener();
  };
  listeners.add(listener);
  window.addEventListener('storage', other);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', other);
  };
}

export const stars = {
  toggle: (id: string) =>
    write(read().includes(id) ? read().filter((s) => s !== id) : [...read(), id]),
  swap: (from: string, to: string) =>
    write([...read().filter((s) => s !== from && s !== to), to]),
  clear: () => write(EMPTY)
};

export const useStars = () => useSyncExternalStore(subscribe, read, () => EMPTY);
