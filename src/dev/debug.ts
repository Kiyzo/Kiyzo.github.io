import { patch, snapshot } from '../core/store';
import type { DebugApi, RendererMode } from '../core/types';

export interface DebugDeps {
  mode: () => RendererMode;
  fps: () => number;
  layers: () => number;
  burst: () => void;
  audioContexts: () => number;
  codesFound: () => string[];
  telemetryAgeMin: () => number;
}

export function installDebugBridge(deps: DebugDeps): void {
  if (!import.meta.env.DEV) return;
  const api: DebugApi = {
    get state() {
      return snapshot();
    },
    fps: deps.fps,
    layers: deps.layers,
    renderer: deps.mode,
    burst: deps.burst,
    setSignal: (v: number) => {
      if (!Number.isFinite(v)) return;
      patch({ signal: Math.max(0, Math.min(100, v)) });
    },
    audioContexts: deps.audioContexts,
    codesFound: deps.codesFound,
    telemetryAgeMin: deps.telemetryAgeMin,
  };
  Object.defineProperty(window, '__signal', { value: api, configurable: true, writable: false });
}
