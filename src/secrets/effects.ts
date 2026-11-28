import { getState } from '../core/store';
import type { Renderer } from '../gfx/renderer';
import type { AudioEngine } from '../ui/audio';
import { registerCode } from './achievements';
import type { SecretCode } from './codes';

export interface EffectDeps {
  renderer: Renderer;
  audio: AudioEngine;
  telemetryJson: () => string | null;
  showChannel: (index: number) => void;
  reduced: () => boolean;
}

function overlay(title: string, text: string, link?: { href: string; label: string }): void {
  const root = document.querySelector<HTMLElement>('#secret-overlay');
  const heading = document.querySelector<HTMLElement>('#secret-title');
  const body = document.querySelector<HTMLElement>('#secret-text');
  if (!root || !heading || !body) return;
  heading.textContent = title;
  body.replaceChildren(document.createTextNode(text));
  if (link) {
    const anchor = document.createElement('a');
    anchor.href = link.href;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    anchor.textContent = link.label;
    body.append(document.createTextNode(' '), anchor);
  }
  root.hidden = false;
}

function walkCat(audio: AudioEngine, reduced: boolean): void {
  const cat = document.createElement('img');
  cat.className = 'cat-walk';
  cat.src = '/media/catty-oops/catty-oops-cave-path.webp';
  cat.alt = 'Кот Кетти проходит по пульту';
  cat.decoding = 'async';
  if (reduced) {
    cat.style.animationDuration = '0.001ms';
  }
  document.body.append(cat);
  window.setTimeout(() => cat.remove(), 4000);
  audio.chirp();
}

export function applyCode(code: SecretCode, deps: EffectDeps): void {
  registerCode(code);
  const state = getState();
  switch (code.name) {
    case 'KONAMI': {
      const raw = document.querySelector<HTMLElement>('#deep-signal-data');
      if (raw) {
        raw.textContent = `${deps.telemetryJson() ?? 'SIGNAL LOST'}\n\nCODES FOUND: ${state.codesFound.length}\nD20: 20`;
      }
      const deep = document.querySelector<HTMLElement>('#deep-signal');
      if (deep) deep.hidden = false;
      break;
    }
    case 'DOTA':
      deps.renderer.burst();
      window.setTimeout(() => window.location.assign('/dota/'), 450);
      break;
    case 'REWIND': {
      deps.showChannel(1);
      const list = document.querySelector<HTMLElement>('#history-list');
      if (list && !deps.reduced()) {
        list.classList.remove('rewinding');
        void list.offsetWidth;
        list.classList.add('rewinding');
      }
      break;
    }
    case 'CAT':
      walkCat(deps.audio, deps.reduced());
      break;
    case 'FORGE':
      overlay('PHOBIA FORGE', 'Тизер: студия собирает новый страшный проект.', { href: 'https://phobiaforge.ru', label: 'phobiaforge.ru ↗' });
      break;
    case 'SLEEP':
      overlay('404: sleep schedule not found', 'Кофеин: ∞. Режим NIGHT SHIFT включён.');
      break;
    case 'COFFEE':
      overlay('ERROR', 'this console runs on energy drinks');
      break;
    case 'MANUAL':
      window.location.assign('/manual/');
      break;
    default:
      break;
  }
}
