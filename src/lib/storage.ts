/**
 * Synchronous key-value storage shared by Supabase Auth and persisted stores.
 * Native: expo-sqlite installs a `localStorage` global backed by SQLite.
 * Web: the browser's own localStorage (the install module is a no-op there).
 */
import 'expo-sqlite/localStorage/install';

const backend = (): Storage | undefined =>
  typeof globalThis.localStorage === 'undefined' ? undefined : globalThis.localStorage;

export const storage = {
  getItem: (key: string): string | null => backend()?.getItem(key) ?? null,
  setItem: (key: string, value: string): void => backend()?.setItem(key, value),
  removeItem: (key: string): void => backend()?.removeItem(key),
};
