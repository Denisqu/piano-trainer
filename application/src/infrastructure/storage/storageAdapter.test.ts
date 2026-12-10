import { describe, expect, it } from 'vitest';
import { BrowserStorageAdapter, MemoryStorageAdapter } from './storageAdapter';

describe('Storage adapters', () => {
  it('stores, reads, removes, and clears JSON values in MemoryStorageAdapter', () => {
    const storage = new MemoryStorageAdapter();
    expect(storage.get('settings')).toBeNull();

    storage.set('settings', { tempo: 90, metronome: true });
    expect(storage.get<{ tempo: number; metronome: boolean }>('settings')).toEqual({
      tempo: 90,
      metronome: true,
    });

    storage.remove('settings');
    expect(storage.get('settings')).toBeNull();

    storage.set('a', 1);
    storage.set('b', 2);
    storage.clear();
    expect(storage.get('a')).toBeNull();
    expect(storage.get('b')).toBeNull();
  });

  it('isolates keys by namespace in BrowserStorageAdapter', () => {
    window.localStorage.clear();
    window.localStorage.setItem('external:key', '"keep"');

    const storage = new BrowserStorageAdapter('piano-trainer-test');
    storage.set('profile', { level: 1 });
    expect(storage.get<{ level: number }>('profile')).toEqual({ level: 1 });

    storage.clear();
    expect(storage.get('profile')).toBeNull();
    expect(window.localStorage.getItem('external:key')).toBe('"keep"');
  });
});
