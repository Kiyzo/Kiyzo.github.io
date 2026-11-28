import { getState } from '../core/store';

const MASTER_GAIN = 0.12;
const RAMP_SECONDS = 0.03;

export interface AudioEngine {
  count(): number;
  toggle(): boolean;
  enableFromGesture(): void;
  setHidden(hidden: boolean): void;
  click(): void;
  chirp(): void;
  burst(): void;
}

export function createAudioEngine(): AudioEngine {
  let context: AudioContext | null = null;
  let master: GainNode | null = null;
  let hum: OscillatorNode | null = null;
  let created = 0;
  let gestureSeen = false;

  function create(): void {
    if (context) return;
    context = new AudioContext();
    created++;
    master = context.createGain();
    master.gain.value = 0;
    master.connect(context.destination);
    hum = context.createOscillator();
    hum.type = 'sawtooth';
    hum.frequency.value = 48;
    const humGain = context.createGain();
    humGain.gain.value = 0.12;
    hum.connect(humGain).connect(master);
    hum.start();
    void context.resume();
  }

  function ramp(target: number): void {
    if (!context || !master) return;
    master.gain.cancelScheduledValues(context.currentTime);
    master.gain.setTargetAtTime(target, context.currentTime, RAMP_SECONDS);
  }

  function tone(frequency: number, duration: number, type: OscillatorType): void {
    if (!context || !master || !getState().audio || context.state !== 'running') return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, context.currentTime);
    gain.gain.setValueAtTime(0, context.currentTime);
    gain.gain.linearRampToValueAtTime(0.5, context.currentTime + RAMP_SECONDS);
    gain.gain.linearRampToValueAtTime(0, context.currentTime + duration);
    oscillator.connect(gain).connect(master);
    oscillator.start();
    oscillator.stop(context.currentTime + duration + RAMP_SECONDS);
  }

  return {
    count: () => created,
    toggle: () => {
      const enabled = !getState().audio;
      if (enabled) {
        gestureSeen = true;
        create();
        void context?.resume();
        ramp(MASTER_GAIN);
      } else {
        ramp(0);
        void context?.suspend();
      }
      return enabled;
    },
    enableFromGesture: () => {
      if (gestureSeen || !getState().audio || context) return;
      gestureSeen = true;
      create();
    },
    setHidden: (hidden) => {
      if (!context) return;
      if (hidden) void context.suspend();
      else if (getState().audio && gestureSeen) void context.resume();
    },
    click: () => tone(220, 0.06, 'square'),
    chirp: () => tone(880, 0.14, 'sine'),
    burst: () => {
      if (!context || !master || !getState().audio || context.state !== 'running') return;
      const frames = Math.floor(context.sampleRate * 0.18);
      const buffer = context.createBuffer(1, frames, context.sampleRate);
      const channel = buffer.getChannelData(0);
      let seed = 1;
      for (let i = 0; i < frames; i++) {
        seed = (seed * 16807) % 2147483647;
        channel[i] = (seed / 2147483647) * 2 - 1;
      }
      const source = context.createBufferSource();
      source.buffer = buffer;
      const gain = context.createGain();
      gain.gain.value = 0.3;
      source.connect(gain).connect(master);
      source.start();
    },
  };
}
