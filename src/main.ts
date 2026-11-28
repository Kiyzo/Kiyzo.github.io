import './styles/tokens.css';
import './styles/console.css';
import './styles/achievements.css';
import { getState, patch } from './core/store';
import { isStale, loadTelemetry, telemetry, telemetryAgeMin } from './core/telemetry';
import { RU } from './core/strings.ru';
import { installDebugBridge } from './dev/debug';
import { createRenderer } from './gfx/renderer';
import { initConsole, showChannel, updateConsole } from './ui/console';
import { renderChannels, studioArchive } from './ui/channels';
import { createAudioEngine } from './ui/audio';
import { CODES } from './secrets/codes';
import { Matcher } from './secrets/matcher';
import { applyCode } from './secrets/effects';
import { initDpad } from './secrets/dpad';

const canvas = document.querySelector<HTMLCanvasElement>('#signal-canvas');
if (!canvas) throw new Error('Signal canvas is missing');

const renderer = createRenderer(canvas);
const audio = createAudioEngine();
const startedAt = performance.now();
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const toast = document.querySelector<HTMLElement>('#toast');
let toastTimer: ReturnType<typeof setTimeout> | null = null;
function showToast(text: string): void {
  if (!toast) return;
  toast.textContent = text;
  toast.hidden = false;
  if (toastTimer !== null) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    if (toast) toast.hidden = true;
  }, 2600);
}

const matcher = new Matcher(CODES, (code) => {
  applyCode(code, {
    renderer,
    audio,
    telemetryJson: () => (telemetry() ? JSON.stringify(telemetry(), null, 2) : null),
    showChannel,
    reduced,
  });
  audio.click();
  showToast(`АЧИВКА: ${code.achievement}`);
});

initConsole({ renderer, onToken: (token) => matcher.push(token) });
initDpad((token) => matcher.push(token));
renderChannels();

const audioButton = document.querySelector<HTMLButtonElement>('#btn-audio');
function paintAudio(): void {
  if (!audioButton) return;
  const enabled = getState().audio;
  audioButton.textContent = !enabled
    ? RU.audioOff
    : audio.count() === 0
      ? RU.audioReady
      : RU.audioOn;
}
audioButton?.addEventListener('click', () => {
  const enabled = audio.toggle();
  patch({ audio: enabled });
  paintAudio();
});
window.addEventListener('pointerdown', () => audio.enableFromGesture(), { once: true });
document.addEventListener('visibilitychange', () => audio.setHidden(document.hidden));
paintAudio();

const ledFps = document.querySelector<HTMLElement>('#led-fps');
const ledLayers = document.querySelector<HTMLElement>('#led-layers');
const ledPerf = document.querySelector<HTMLElement>('#led-perf');
const ledSync = document.querySelector<HTMLElement>('#led-sync');
const ledBuild = document.querySelector<HTMLElement>('#led-build');
const ledUptime = document.querySelector<HTMLElement>('#led-uptime');

function paintLeds(): void {
  if (ledFps) ledFps.textContent = String(Math.round(renderer.fps()));
  if (ledLayers) ledLayers.textContent = String(renderer.layers());
  if (ledPerf) ledPerf.textContent = renderer.qualityLabel();
  if (ledBuild) ledBuild.textContent = telemetry()?.buildId ?? 'LOCAL';
  if (ledUptime) ledUptime.textContent = `${Math.floor((performance.now() - startedAt) / 1000)}s`;
  if (ledSync) {
    if (studioArchive()) ledSync.textContent = RU.archive;
    else if (!telemetry() || isStale()) ledSync.textContent = RU.signalLost;
    else ledSync.textContent = RU.syncAgo(telemetryAgeMin());
  }
}

let lastLed = 0;
function frame(now: number): void {
  updateConsole(now);
  if (!document.hidden) renderer.render(now / 1000, getState());
  if (now - lastLed > 250) {
    paintLeds();
    paintAudio();
    lastLed = now;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

void loadTelemetry().then(() => {
  renderChannels();
  paintLeds();
});

installDebugBridge({
  mode: () => renderer.mode(),
  fps: () => renderer.fps(),
  layers: () => renderer.layers(),
  burst: () => renderer.burst(),
  audioContexts: () => audio.count(),
  codesFound: () => [...getState().codesFound],
  telemetryAgeMin,
});
