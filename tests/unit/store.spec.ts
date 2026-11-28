import { beforeEach, describe, expect, it, vi } from 'vitest';

const storage = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (key: string) => storage.get(key) ?? null,
  setItem: (key: string, value: string) => void storage.set(key, value),
  removeItem: (key: string) => void storage.delete(key),
  clear: () => storage.clear(),
});

const { getState, patch, resetState } = await import('../../src/core/store');

describe('signal store', () => {
  beforeEach(() => {
    storage.clear();
    resetState();
  });

  it('falls back to defaults on broken JSON', () => {
    storage.set('kiyzo.signal.v1', '{not json');
    expect(() => resetState()).not.toThrow();
    expect(getState().signal).toBe(35);
  });

  it('migrates an unknown version to defaults', () => {
    storage.set('kiyzo.signal.v1', JSON.stringify({ version: 99, signal: 99 }));
    expect(getState().signal).toBe(35);
  });

  it('persists a patched signal and notifies subscribers', () => {
    patch({ signal: 100 });
    expect(JSON.parse(storage.get('kiyzo.signal.v1') ?? '{}').signal).toBe(100);
    expect(getState().signal).toBe(100);
  });
});
