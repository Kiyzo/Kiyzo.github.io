import { afterEach, describe, expect, it, vi } from 'vitest';
import { CODES } from '../../src/secrets/codes';
import { Matcher } from '../../src/secrets/matcher';

const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'KeyB', 'KeyA'];
const DOTA = ['KeyD', 'KeyO', 'KeyT', 'KeyA'];

function matcher() {
  const found: string[] = [];
  const instance = new Matcher(CODES, (code) => found.push(code.name));
  return { instance, found };
}

function feed(instance: Matcher, tokens: string[]) {
  for (const token of tokens) instance.push(token);
}

afterEach(() => vi.useRealTimers());

describe('secret matcher', () => {
  it('accepts the full Konami code and clears the buffer', () => {
    const { instance, found } = matcher();
    feed(instance, KONAMI);
    expect(found).toEqual(['KONAMI']);
    expect(instance.size()).toBe(0);
  });

  it('resets after 1200 ms idle', () => {
    vi.useFakeTimers();
    const { instance, found } = matcher();
    feed(instance, KONAMI.slice(0, 4));
    vi.advanceTimersByTime(1201);
    feed(instance, KONAMI.slice(4));
    expect(found).toEqual([]);
    expect(instance.size()).toBe(KONAMI.length - 4);
  });

  it('ignores false prefixes', () => {
    const { instance, found } = matcher();
    feed(instance, ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowLeft', ...KONAMI.slice(5)]);
    expect(found).toEqual([]);
  });

  it('survives a full 24-token buffer and accepts two codes in a row', () => {
    const { instance, found } = matcher();
    feed(instance, Array.from({ length: 24 }, () => 'KeyZ'));
    feed(instance, KONAMI);
    feed(instance, DOTA);
    expect(instance.size()).toBeLessThanOrEqual(24);
    expect(found).toEqual(['KONAMI', 'DOTA']);
  });
});
