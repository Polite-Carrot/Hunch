/**
 * Tiny async key-value wrapper. v1 is backed by localStorage; swapping in a
 * backend (or Capacitor Preferences) only means providing another KV.
 * The API is async so a network-backed implementation drops straight in.
 */
export interface KV {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T): Promise<void>;
  remove(key: string): Promise<void>;
}

const PREFIX = 'hunch:';

export function localKV(): KV {
  const mem = new Map<string, string>(); // fallback when storage is blocked (private mode etc.)
  const ls = (() => {
    try {
      localStorage.setItem(PREFIX + 't', '1');
      localStorage.removeItem(PREFIX + 't');
      return localStorage;
    } catch {
      return null;
    }
  })();
  return {
    async get<T>(key: string) {
      const raw = ls ? ls.getItem(PREFIX + key) : (mem.get(key) ?? null);
      if (raw == null) return null;
      try {
        return JSON.parse(raw) as T;
      } catch {
        return null;
      }
    },
    async set<T>(key: string, value: T) {
      const raw = JSON.stringify(value);
      if (ls) ls.setItem(PREFIX + key, raw);
      else mem.set(key, raw);
    },
    async remove(key: string) {
      if (ls) ls.removeItem(PREFIX + key);
      else mem.delete(key);
    },
  };
}

export const kv: KV = localKV();
