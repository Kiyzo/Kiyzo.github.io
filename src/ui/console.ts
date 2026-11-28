import { getState, patch, subscribe } from '../core/store';
import { BASE_PARAMS, DEEP_PARAMS, TRANSITION_MS, interpolateParams, type NoiseParams } from '../core/presets';
import { RU } from '../core/strings.ru';
import type { PerfMode, SignalState } from '../core/types';
import type { Renderer } from '../gfx/renderer';
import { AUTO_NOISE_MS, USER_HOLD_MS, dominantKind, isHeld, nextKind, type NoiseKind } from '../core/noise-cycle';
import { renderAchievements } from './achievements-view';

const CHANNELS = ['signal', 'log', 'missions', 'tools', 'comms'] as const;
const PERF_MODES: PerfMode[] = ['auto', 'low', 'high'];

export interface ConsoleDeps {
  renderer: Renderer;
  onToken?: (code: string) => void;
}

let transition: { from: NoiseParams; to: NoiseParams; start: number } | null = null;
let activePreset = false;
let noiseHoldUntil = 0;

function byId<T extends HTMLElement = HTMLElement>(id: string): T | null {
  return document.getElementById(id) as T | null;
}

function currentParams(): NoiseParams {
  const state = getState();
  return {
    weights: { ...state.weights },
    scale: [...state.scale],
    offset: [...state.offset],
    palette: BASE_PARAMS.palette,
  };
}

function applyParams(params: NoiseParams): void {
  patch({
    weights: { ...params.weights },
    scale: [...params.scale],
    offset: [...params.offset],
  });
  deps.renderer.setPalette(params.palette);
}

function manualChange(change: Partial<SignalState>): void {
  transition = null;
  activePreset = false;
  patch({ preset: null, ...change });
  syncUi();
}

let deps: ConsoleDeps;

type HistoryMode = 'push' | 'none';

function channelUrl(index: number): string {
  return index === 0 ? '/' : `/${CHANNELS[index] ?? 'signal'}/`;
}

function setChannel(index: number, announce = true, mode: HistoryMode = 'push'): void {
  const count = CHANNELS.length;
  const target = ((index % count) + count) % count;
  for (let i = 0; i < count; i++) {
    const section = byId(CHANNELS[i] ?? 'signal');
    if (section) section.hidden = i !== target;
  }
  patch({ channel: target });
  const name = RU.channels[target] ?? '';
  const announcer = byId('channel-announcer');
  if (announcer && announce) announcer.textContent = `КАНАЛ ${String(target).padStart(2, '0')}: ${name}`;
  if (mode === 'push') history.pushState({ signalChannel: target }, '', channelUrl(target));
  deps.renderer.pulse();
}

function channelFromLocation(): number {
  const segments = location.pathname.split('/').filter(Boolean);
  const segment = segments[segments.length - 1] ?? '';
  const byPath = CHANNELS.indexOf(segment as (typeof CHANNELS)[number]);
  if (byPath >= 0) return byPath;
  // Legacy deep links such as /#missions keep working.
  const byHash = CHANNELS.indexOf(location.hash.slice(1) as (typeof CHANNELS)[number]);
  return byHash >= 0 ? byHash : 0;
}

function weightsFor(kind: NoiseKind) {
  return { random: kind === 'random' ? 1 : 0, perlin: kind === 'perlin' ? 1 : 0, voronoi: kind === 'voronoi' ? 1 : 0 };
}

function chooseWeight(kind: NoiseKind): void {
  noiseHoldUntil = performance.now() + USER_HOLD_MS;
  manualChange({ weights: weightsFor(kind) });
}

/** Automatic switch: 3 s normally, postponed for 20 s after a manual choice. */
function autoNoise(): void {
  if (transition || activePreset || isHeld(noiseHoldUntil, performance.now())) return;
  const state = getState();
  const kind = nextKind(dominantKind(state.weights));
  patch({ weights: weightsFor(kind) });
  syncUi();
}

function changeScale(delta: number): void {
  const scale = [...getState().scale];
  scale[0] = Math.max(0.25, Math.min(4, (scale[0] ?? 1) + delta));
  manualChange({ scale: [scale[0] ?? 1, scale[1] ?? 1, scale[2] ?? 1] });
}

function changeOverlay(delta: number): void {
  const overlay = Math.max(0.5, Math.min(2.5, getState().overlay + delta));
  manualChange({ overlay });
}

function togglePreset(): void {
  activePreset = !activePreset;
  transition = {
    from: currentParams(),
    to: activePreset ? DEEP_PARAMS : BASE_PARAMS,
    start: performance.now(),
  };
  patch({ preset: activePreset ? 'DEEP' : null });
}

function cyclePerf(): void {
  const state = getState();
  const next = PERF_MODES[(PERF_MODES.indexOf(state.perf) + 1) % PERF_MODES.length] ?? 'auto';
  patch({ perf: next });
  const button = byId('btn-perf');
  if (button) button.textContent = next.toUpperCase();
}

function closeOverlays(): void {
  for (const id of ['deep-signal', 'secret-overlay', 'achievements-overlay', 'dpad']) {
    const overlay = byId(id);
    if (overlay) overlay.hidden = true;
  }
}

function syncUi(): void {
  const state = getState();
  const range = byId<HTMLInputElement>('signal-range');
  if (range && Number(range.value) !== state.signal) range.value = String(state.signal);
  const value = byId('signal-value');
  if (value) value.textContent = `${state.signal}%`;
  const scale = byId('scale-value');
  if (scale) scale.textContent = (state.scale[0] ?? 1).toFixed(2);
  const overlay = byId('overlay-value');
  if (overlay) overlay.textContent = state.overlay.toFixed(2);
  for (const [id, key] of [['btn-random', 'random'], ['btn-perlin', 'perlin'], ['btn-voronoi', 'voronoi']] as const) {
    byId(id)?.setAttribute('aria-pressed', String(state.weights[key] >= 0.9));
  }
  const perf = byId('btn-perf');
  if (perf) perf.textContent = state.perf.toUpperCase();
}

export function initConsole(options: ConsoleDeps): void {
  deps = options;
  byId('signal-range')?.addEventListener('input', (event) => {
    manualChange({ signal: Number((event.target as HTMLInputElement).value) });
  });
  byId('btn-random')?.addEventListener('click', () => chooseWeight('random'));
  byId('btn-perlin')?.addEventListener('click', () => chooseWeight('perlin'));
  byId('btn-voronoi')?.addEventListener('click', () => chooseWeight('voronoi'));
  byId('btn-scale-down')?.addEventListener('click', () => changeScale(-0.2));
  byId('btn-scale-up')?.addEventListener('click', () => changeScale(0.2));
  byId('btn-overlay-down')?.addEventListener('click', () => changeOverlay(-0.2));
  byId('btn-overlay-up')?.addEventListener('click', () => changeOverlay(0.2));
  byId('btn-preset')?.addEventListener('click', togglePreset);
  byId('btn-perf')?.addEventListener('click', cyclePerf);
  byId('btn-burst')?.addEventListener('click', () => deps.renderer.burst());
  byId('btn-channel-prev')?.addEventListener('click', () => setChannel(getState().channel - 1));
  byId('btn-channel-next')?.addEventListener('click', () => setChannel(getState().channel + 1));
  byId('deep-close')?.addEventListener('click', closeOverlays);
  byId('secret-close')?.addEventListener('click', closeOverlays);
  byId('achievements-close')?.addEventListener('click', closeOverlays);
  byId('btn-achievements')?.addEventListener('click', () => {
    const list = byId('achievements-list');
    const overlay = byId('achievements-overlay');
    if (list) renderAchievements(list);
    if (overlay) overlay.hidden = false;
  });
  window.setInterval(autoNoise, AUTO_NOISE_MS);

  window.addEventListener('keydown', (event) => {
    const target = event.target as HTMLElement | null;
    if (target?.matches('input, textarea, select, [contenteditable="true"]')) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    switch (event.code) {
      case 'Digit0':
        manualChange({ signal: getState().signal === 100 ? 0 : 100 });
        break;
      case 'BracketLeft':
        changeScale(-0.2);
        break;
      case 'BracketRight':
        changeScale(0.2);
        break;
      case 'Minus':
        changeOverlay(-0.2);
        break;
      case 'Equal':
        changeOverlay(0.2);
        break;
      case 'Digit1':
        chooseWeight('random');
        break;
      case 'Digit2':
        chooseWeight('perlin');
        break;
      case 'Digit3':
        chooseWeight('voronoi');
        break;
      case 'Digit4':
        togglePreset();
        break;
      case 'Digit5':
        cyclePerf();
        break;
      case 'Space':
        event.preventDefault();
        deps.renderer.burst();
        break;
      case 'Comma':
        setChannel(getState().channel - 1);
        break;
      case 'Period':
        setChannel(getState().channel + 1);
        break;
      case 'Slash':
        if (event.key === '?') window.location.assign('/manual/');
        break;
      case 'Escape':
        closeOverlays();
        break;
      default:
        deps.onToken?.(event.code);
    }
  });

  byId('btn-back')?.addEventListener('click', () => history.back());

  window.addEventListener('hashchange', () => setChannel(channelFromLocation(), false, 'none'));
  window.addEventListener('popstate', () => setChannel(channelFromLocation(), false, 'none'));

  subscribe(syncUi);
  setChannel(channelFromLocation(), false, 'none');
  deps.renderer.setPalette(BASE_PARAMS.palette);
}

export function showChannel(index: number): void {
  setChannel(index);
}

/** Called from the animation loop: advances the 2.0 s preset transition. */
export function updateConsole(now: number): void {
  if (!transition) return;
  const t = (now - transition.start) / TRANSITION_MS;
  applyParams(interpolateParams(transition.from, transition.to, t));
  if (t >= 1) transition = null;
}
