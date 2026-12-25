import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

import { PAINTED_EXTRA_SYMBOLS, PAINTED_SYMBOL_ALIAS, SEA_STAMP_CATEGORIES, WM_CATEGORIES, WORLD_SYMBOLS } from '@/lib/constants/terrain/world-channels';

const cat = { baseScale: 1 };

const catalog = vi.hoisted(() => ({ withWm: true }));

vi.mock('@/lib/constants/terrain/stamps', () => {
    const ids = ['city', 'town', 'castle', 'wm-city', 'wm-port', 'ship'];

    return {
        STAMP_CATALOG: new Proxy({}, { get: () => new Proxy({}, { get: (_, id: string) => (ids.includes(id) ? cat : undefined) }) }),
        stampVariants: (_style: string, id: string) =>
            ['city', 'town', 'castle', 'ship'].includes(id) || (catalog.withWm && ['wm-city', 'wm-port'].includes(id)) ? ['/x.webp'] : [],
    };
});

describe('painted world symbols', () => {
    it('shows the wm twin instead of the aliased symbol when the catalog has it', async () => {
        const { landObjectTypes } = await import('../object-types');

        const ids = landObjectTypes('color', 'painted').flatMap((x) => x.stamps);

        expect(ids).toContain('wm-city');
        expect(ids).not.toContain('city');
        expect(ids).toContain('town');
        expect(ids).toContain('wm-port');
    });

    it('falls back to the old symbols without the wm category', async () => {
        catalog.withWm = false;

        const { landObjectTypes } = await import('../object-types');

        const ids = landObjectTypes('color', 'painted').flatMap((x) => x.stamps);

        expect(ids).toContain('city');
        expect(ids).not.toContain('wm-city');
    });

    it('schematic always keeps the old symbols', async () => {
        catalog.withWm = true;

        const { landObjectTypes } = await import('../object-types');

        const ids = landObjectTypes('color', 'schematic').flatMap((x) => x.stamps);

        expect(ids).toContain('city');
        expect(ids).not.toContain('wm-city');
        expect(ids).not.toContain('wm-port');
    });

    it('aliases point at wm categories', () => {
        Object.values(PAINTED_SYMBOL_ALIAS).forEach((id) => expect(WM_CATEGORIES).toContain(id));
    });
});

describe('terrain.stamps translations', () => {
    it.each(['uk', 'en'])('%s has a key for every symbol category', (lang) => {
        const stamps = JSON.parse(readFileSync(`messages/${lang}/terrain.json`, 'utf8')).stamps as Record<string, string>;

        [...WORLD_SYMBOLS, ...SEA_STAMP_CATEGORIES, ...WM_CATEGORIES].forEach((id) => expect(stamps[id], id).toBeTruthy());
    });
});

describe('faction castles and landmarks', () => {
    it('are offered as painted land symbols and aliased from hill', () => {
        const extras = ['wm-castle-necro', 'wm-castle-dwarf', 'wm-castle-elf', 'wm-palace-east', 'wm-camp-orc'];

        extras.forEach((id) => {
            expect(PAINTED_EXTRA_SYMBOLS).toContain(id);
            expect(WM_CATEGORIES).toContain(id);
        });

        expect(PAINTED_SYMBOL_ALIAS.hill).toBe('wm-hill');
    });
});
