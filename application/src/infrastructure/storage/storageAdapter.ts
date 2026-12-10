export interface KeyValueStorage {
  get<T>(key: string): T | null;
  set<T>(key: string, value: T): void;
  remove(key: string): void;
  clear(): void;
}

export class BrowserStorageAdapter implements KeyValueStorage {
  private readonly namespace: string;

  constructor(namespace = 'piano-trainer') {
    this.namespace = namespace;
  }

  get<T>(key: string): T | null {
    try {
      const raw = window.localStorage.getItem(this.prefix(key));
      if (raw === null) {
        return null;
      }
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  set<T>(key: string, value: T): void {
    try {
      window.localStorage.setItem(this.prefix(key), JSON.stringify(value));
    } catch {
      // Ignore quota or unavailable storage errors in restricted environments.
    }
  }

  remove(key: string): void {
    try {
      window.localStorage.removeItem(this.prefix(key));
    } catch {
      // Ignore storage errors.
    }
  }

  clear(): void {
    try {
      const prefix = `${this.namespace}:`;
      const keysToRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const key = window.localStorage.key(i);
        if (key && key.startsWith(prefix)) {
          keysToRemove.push(key);
        }
      }
      for (const key of keysToRemove) {
        window.localStorage.removeItem(key);
      }
    } catch {
      // Ignore storage errors.
    }
  }

  private prefix(key: string): string {
    return `${this.namespace}:${key}`;
  }
}

export class MemoryStorageAdapter implements KeyValueStorage {
  private readonly store = new Map<string, string>();

  get<T>(key: string): T | null {
    const raw = this.store.get(key);
    if (raw === undefined) {
      return null;
    }
    return JSON.parse(raw) as T;
  }

  set<T>(key: string, value: T): void {
    this.store.set(key, JSON.stringify(value));
  }

  remove(key: string): void {
    this.store.delete(key);
  }

  clear(): void {
    this.store.clear();
  }
}
