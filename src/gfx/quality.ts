import type { PerfMode } from '../core/types';

export interface Quality {
  layers: number;
  rtScale: number;
  staticFrame: boolean;
  label: 'AUTO' | 'LOW';
  calm: number;
}

export function baseQuality(mobile: boolean, perf: PerfMode): Quality {
  const layers = perf === 'low' ? 1 : mobile ? 2 : 3;
  return { layers, rtScale: perf === 'low' ? 0.5 : 0.65, staticFrame: false, label: 'AUTO', calm: 0 };
}

/** Ladder from §12: >22ms drops a layer, >33ms shrinks the RT, >50ms freezes the frame. */
export function nextQuality(prev: Quality, frameMs: number, mobile: boolean, perf: PerfMode): Quality {
  const base = baseQuality(mobile, perf);
  if (frameMs > 50) return { layers: 1, rtScale: 0.5, staticFrame: true, label: 'LOW', calm: 0 };
  if (frameMs > 33) return { ...prev, rtScale: Math.max(0.5, prev.rtScale - 0.15), staticFrame: false, label: 'AUTO', calm: 0 };
  if (frameMs > 22) return { ...prev, layers: Math.max(1, prev.layers - 1), staticFrame: false, label: 'AUTO', calm: 0 };
  const calm = prev.calm + 1;
  if (calm > 180 && (prev.layers < base.layers || prev.rtScale < base.rtScale)) {
    return {
      layers: Math.min(base.layers, prev.layers + 1),
      rtScale: Math.min(base.rtScale, prev.rtScale + 0.05),
      staticFrame: false,
      label: 'AUTO',
      calm: 0,
    };
  }
  return { ...prev, calm };
}
