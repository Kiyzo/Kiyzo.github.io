import type { PerfMode, SignalState } from './types';

const KEY = 'kiyzo.signal.v1';

export const DEFAULTS: SignalState = {
  version: 1,
  signal: 35,
  weights: { random: 0.34, perlin: 0.33, voronoi: 0.33 },
  scale: [1, 1, 1],
  offset: [0, 0],
  overlay: 1,
  perf: 'auto' as PerfMode,
  audio: false,
  channel: 0,
  preset: null,
  achievements: [],
  codesFound: [],
};

function fresh(): SignalState {
  return structuredClone(DEFAULTS);
}

function load(): SignalState {
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    if (!raw) return fresh();
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return fresh();
    const data = parsed as Partial<SignalState>;
    if (data.version !== 1) return fresh();
    const base = fresh();
    return {
      ...base,
      ...data,
      weights: { ...base.weights, ...(data.weights ?? {}) },
      scale: Array.isArray(data.scale) && data.scale.length === 3 ? [...data.scale] as [number, number, number] : base.scale,
      offset: Array.isArray(data.offset) && data.offset.length === 2 ? [...data.offset] as [number, number] : base.offset,
      achievements: Array.isArray(data.achievements) ? data.achievements.filter((x): x is string => typeof x === 'string') : [],
      codesFound: Array.isArray(data.codesFound) ? data.codesFound.filter((x): x is string => typeof x === 'string') : [],
    };
  } catch {
    return fresh();
  }
}

let state: SignalState = load();
const listeners = new Set<(next: SignalState) => void>();

function persist(): void {
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage can be unavailable; the console still works */
  }
}

export function getState(): SignalState {
  return state;
}

export function snapshot(): SignalState {
  return structuredClone(state);
}

export function patch(change: Partial<SignalState>): void {
  state = { ...state, ...change };
  persist();
  for (const listener of listeners) listener(state);
}

export function subscribe(listener: (next: SignalState) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function resetState(): void {
  state = fresh();
  persist();
  for (const listener of listeners) listener(state);
}
