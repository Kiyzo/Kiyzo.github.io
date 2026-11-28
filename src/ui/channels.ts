import historyYaml from '../../content/history.yml?raw';
import toolsYaml from '../../content/tools.yml?raw';
import snapshotJson from '../../data/studio.snapshot.json';
import { parseSimpleYaml, type ContentEntry } from '../core/content';
import { isStale, telemetry } from '../core/telemetry';
import { RU } from '../core/strings.ru';
import type { StudioProject } from '../core/types';

interface Snapshot {
  stale: boolean;
  fetchedAt: string;
  source: string;
  projects: StudioProject[];
}

const snapshot = snapshotJson as Snapshot;

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function link(href: string, label: string): HTMLAnchorElement {
  const anchor = element('a', undefined, label);
  anchor.href = href;
  if (!href.startsWith('/')) {
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
  }
  return anchor;
}

function appendFact(parent: HTMLElement, label: string, value: string): void {
  const line = element('p', 'fact', `${label}: `);
  line.append(element('b', undefined, value));
  parent.append(line);
}

function renderHistory(): void {
  const list = document.querySelector<HTMLOListElement>('#history-list');
  if (!list) return;
  list.replaceChildren();
  for (const entry of parseSimpleYaml(historyYaml)) {
    const item = element('li');
    item.append(element('b', undefined, entry.date ?? RU.noData));
    item.append(element('span', undefined, ` — ${entry.title ?? RU.noData}`));
    if (entry.detail) item.append(element('span', 'muted', `. ${entry.detail}`));
    if (entry.source) {
      item.append(document.createTextNode(' '));
      item.append(link(entry.source, 'SOURCE ↗'));
    }
    list.append(item);
  }

  const block = document.querySelector<HTMLElement>('#telemetry-block');
  if (!block) return;
  block.replaceChildren();
  const data = telemetry();
  if (!data || isStale()) {
    block.append(element('p', 'fact', RU.signalLost));
    return;
  }
  appendFact(block, 'АККАУНТ', `${data.account.created} · ${data.account.repos} репо`);
  appendFact(block, 'DOTA ОНЛАЙН', data.dota.current === null ? RU.signalLost : String(data.dota.current));
  if (data.dota.peakMeasured !== null) {
    appendFact(block, RU.peak(data.dota.samples), String(data.dota.peakMeasured));
  }
}

function renderProject(project: StudioProject): HTMLElement {
  const card = element('article', 'card');
  const heading = element('h3', undefined, project.name);
  card.append(heading);
  appendFact(card, 'ФАЙЛ', `${project.file} · ${project.slot}`);
  appendFact(card, 'СТАТУС', `${project.status} · ${project.platform || RU.noData}`);
  if (project.genres.length) appendFact(card, 'ЖАНР', project.genres.join(', '));
  if (project.version) appendFact(card, 'ВЕРСИЯ', project.version);
  appendFact(card, 'ВЫХОД', project.releasedAt ?? RU.noData);
  appendFact(card, 'ОБНОВЛЕНО', project.updatedAt ?? RU.noData);
  if (project.progress !== null) appendFact(card, 'ПРОГРЕСС', `${project.progress}%`);
  if (project.rating) appendFact(card, 'РЕЙТИНГ', `${project.rating.value}/5 · ${project.rating.count} оценки`);
  if (project.storeUrl) card.append(link(project.storeUrl, 'МАГАЗИН ↗'));
  card.append(document.createTextNode(' '));
  card.append(link(project.source, 'ИСТОЧНИК ↗'));

  for (const capture of project.captures) {
    const figure = element('figure', 'capture');
    const image = element('img');
    image.src = capture.local;
    image.alt = capture.alt;
    image.loading = 'lazy';
    image.decoding = 'async';
    image.width = capture.width ?? 640;
    image.height = capture.height ?? 360;
    figure.append(image);
    const caption = element('figcaption', 'muted', capture.alt);
    caption.append(document.createTextNode(' '));
    caption.append(link(project.pageUrl, 'ИСТОЧНИК ↗'));
    figure.append(caption);
    card.append(figure);
  }
  return card;
}

function renderProjects(): void {
  const list = document.querySelector<HTMLElement>('#projects-list');
  if (!list) return;
  list.replaceChildren();
  for (const project of snapshot.projects) list.append(renderProject(project));
  if (snapshot.stale) {
    const note = element('p', 'fact', RU.archive);
    list.prepend(note);
  }
}

function renderTools(): void {
  const list = document.querySelector<HTMLElement>('#tools-list');
  if (!list) return;
  list.replaceChildren();
  const data = telemetry();
  for (const tool of parseSimpleYaml(toolsYaml) as ContentEntry[]) {
    const card = element('article', 'card');
    card.append(element('h3', undefined, tool.name ?? RU.noData));
    const repo = data?.repos.find((item) => item.name === tool.id);
    appendFact(card, 'РЕЛИЗ', repo?.latestTag ?? RU.noData);
    card.append(link(tool.page ?? tool.source ?? '', 'ИСТОЧНИК ↗'));
    list.append(card);
  }
}

export function renderChannels(): void {
  renderHistory();
  renderProjects();
  renderTools();
}

export function studioArchive(): boolean {
  return snapshot.stale;
}

export function studioFetchedAt(): string {
  return snapshot.fetchedAt;
}
