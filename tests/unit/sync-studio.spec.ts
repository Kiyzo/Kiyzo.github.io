import { describe, expect, it } from 'vitest';
import { cattyConflict, disallowedPaths, findGame, mapProject } from '../../scripts/sync-studio.mjs';

const cattyHtml = `<html><head>
<script type="application/ld+json">{"@context":"https://schema.org","@type":"VideoGame","name":"Catty Oops","genre":["Платформер","Казуальная"],"gamePlatform":"Android","softwareVersion":"1.1.0","datePublished":"2025-10-20","dateModified":"2026-11-13","aggregateRating":{"ratingValue":4.5,"ratingCount":2},"downloadUrl":"https://play.google.com/store/apps/details?id=com.PhobiaForge.CattyOpps"}</script>
</head><body><p>19 окт. 2025 г. — релиз. Обновление 31 окт. 2025.</p></body></html>`;

const sewerageHtml = `<html><head>
<script type="application/ld+json">{"@graph":[{"@type":"VideoGame","name":"Sewerage","genre":["Horror","Exploration","Atmospheric"],"creativeWorkStatus":"InDevelopment","dateModified":"2026-11-16"}]}</script>
</head><body><p>ПРОГРЕСС 44%</p></body></html>`;

describe('sync-studio', () => {
  it('respects robots.txt disallow rules', () => {
    const denied = disallowedPaths('User-agent: *\nDisallow: /assets/i18n/projects/\n');
    expect(denied.some((path: string) => '/assets/i18n/projects/ru.json'.startsWith(path))).toBe(true);
    expect(denied.some((path: string) => '/projects/catty-oops'.startsWith(path))).toBe(false);
  });

  it('maps JSON-LD with verified values and keeps the rating count', () => {
    const project = mapProject('catty-oops', cattyHtml, undefined);
    expect(project.name).toBe('Catty Oops');
    expect(project.status).toBe('UPDATED');
    expect(project.releasedAt).toBe('2025-10-20');
    expect(project.rating).toEqual({ value: 4.5, count: 2 });
  });

  it('maps InDevelopment to WIP and reads progress from the visible page', () => {
    const project = mapProject('sewerage', sewerageHtml, undefined);
    expect(project.status).toBe('WIP');
    expect(project.progress).toBe(44);
    expect(project.storeUrl).toBeNull();
  });

  it('records the known date conflict and always chooses JSON-LD', () => {
    const game = findGame([{ '@type': 'VideoGame' }]);
    expect(game).toBeTruthy();
    const conflict = cattyConflict(cattyHtml, '2025-10-20');
    expect(conflict).toMatchObject({ jsonLd: '2025-10-20', ui: '2025-10-19', news: '2025-10-31', chosen: '2025-10-20' });
  });
});
