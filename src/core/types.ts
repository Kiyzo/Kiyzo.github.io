export type ProjectStatus = 'PLAYABLE' | 'UPDATED' | 'WIP' | 'CONCEPT';

export interface MediaRef {
  local: string;
  origin: string;
  alt: string;
  bytes: number;
  sha256: string;
  width?: number;
  height?: number;
}

export interface StudioProject {
  id: 'catty-oops' | 'sewerage';
  file: string;
  slot: string;
  name: string;
  tagline: string;
  status: ProjectStatus;
  genres: string[];
  platform: string;
  version: string | null;
  releasedAt: string | null;
  updatedAt: string | null;
  progress: number | null;
  rating: { value: number; count: number } | null;
  storeUrl: string | null;
  pageUrl: string;
  captures: MediaRef[];
  changelog: { version: string; text: string }[];
  source: string;
  fetchedAt: string;
}

export interface RepoFact {
  name: string;
  createdAt: string;
  latestTag: string | null;
  assets: number;
  url: string;
  source: string;
}

export interface Telemetry {
  generatedAt: string;
  buildId: string;
  account: { created: string; repos: number; followers: number };
  repos: RepoFact[];
  dota: { current: number | null; peakMeasured: number | null; samples: number };
}

export type PerfMode = 'auto' | 'low' | 'high';
export type RendererMode = 'webgl2' | 'webgl1' | 'css';

export interface SignalState {
  version: 1;
  signal: number;
  weights: { random: number; perlin: number; voronoi: number };
  scale: [number, number, number];
  offset: [number, number];
  overlay: number;
  perf: PerfMode;
  audio: boolean;
  channel: number;
  preset: string | null;
  achievements: string[];
  codesFound: string[];
}

export interface DebugApi {
  state: SignalState;
  fps: () => number;
  layers: () => number;
  renderer: () => RendererMode;
  burst: () => void;
  setSignal: (v: number) => void;
  audioContexts: () => number;
  codesFound: () => string[];
  telemetryAgeMin: () => number;
}
