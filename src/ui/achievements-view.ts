import { getState } from '../core/store';
import { CODES } from '../secrets/codes';

export function renderAchievements(container: HTMLElement): void {
  const state = getState();
  container.replaceChildren();

  const progress = document.createElement('p');
  progress.id = 'achievements-progress';
  progress.className = 'achievements-progress';
  progress.textContent = `АЧИВКИ: ${state.achievements.length} / ${CODES.length}`;
  container.append(progress);

  const list = document.createElement('ul');
  list.className = 'achievements-list';
  for (const code of CODES) {
    const found = state.codesFound.includes(code.name);
    const item = document.createElement('li');
    item.className = found ? 'achievement is-found' : 'achievement is-locked';
    const badge = document.createElement('b');
    badge.textContent = found ? '✓' : '—';
    const name = document.createElement('span');
    name.textContent = `${code.achievement} · ${code.name}`;
    item.append(badge, name);
    list.append(item);
  }
  container.append(list);
}
