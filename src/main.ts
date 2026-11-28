import './styles/tokens.css';
import './styles/console.css';
import { getState, patch, subscribe } from './core/store';
import { isStale, loadTelemetry, telemetry, telemetryAgeMin } from './core/telemetry';
import { RU } from './core/strings.ru';
import { installDebugBridge } from './dev/debug';
import { createRenderer } from './gfx/renderer';

const canvas = document.querySelector<HTMLCanvasElement>('#signal-canvas');
if (!canvas) throw new Error('Signal canvas is missing');

const renderer = createRenderer(canvas);
const startedAt = performance.now();

const range = document.querySelector<HTMLInputElement>('#signal-range');
const signalValue = document.querySelector<HTMLOutputElement>('#signal-value');
const ledFps = document.querySelector<HTMLElement>('#led-fps');
const ledLayers = document.querySelector<HTMLElement>('#led-layers');
const ledPerf = document.querySelector<HTMLElement>('#led-perf');
const ledSync = document.querySelector<HTMLElement>('#led-sync');
const ledBuild = document.querySelector<HTMLElement>('#led-build');
const ledUptime = document.querySelector<HTMLElement>('#led-uptime');

range?.addEventListener('input', () => patch({ signal: Number(range.value) }));

subscribe((state) => {
  if (range && Number(range.value) !== state.signal) range.value = String(state.signal);
  if (signalValue) signalValue.textContent = `${state.signal}%`;
});

function paintLeds(): void {
  const state = getState();
  if (ledFps) ledFps.textContent = String(Math.round(renderer.fps()));
  if (ledLayers) ledLayers.textContent = String(renderer.layers());
  if (ledPerf) ledPerf.textContent = renderer.qualityLabel();
  if (ledBuild) ledBuild.textContent = telemetry()?.buildId ?? 'LOCAL';
  if (ledUptime) ledUptime.textContent = `${Math.floor((performance.now() - startedAt) / 1000)}s`;
  if (ledSync) {
    if (!telemetry() || isStale()) ledSync.textContent = RU.signalLost;
    else ledSync.textContent = RU.syncAgo(telemetryAgeMin());
  }
}

let lastLed = 0;
function frame(now: number): void {
  if (!document.hidden) renderer.render(now / 1000, getState());
  if (now - lastLed > 250) {
    paintLeds();
    lastLed = now;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

void loadTelemetry().then(() => paintLeds());

installDebugBridge({
  mode: () => renderer.mode(),
  fps: () => renderer.fps(),
  layers: () => renderer.layers(),
  burst: () => renderer.burst(),
  audioContexts: () => 0,
  codesFound: () => [],
  telemetryAgeMin,
});
