import { describe, expect, it } from 'vitest';

import {
    DM_DASHBOARD_SECTIONS,
    PLAYER_DASHBOARD_SECTIONS,
    PLAYER_LIBRARY_KEYS,
} from '@/lib/constants/campaign/dashboard';
import { LOCALES } from '@/lib/i18n/config';
import { localSource } from '@/lib/i18n/scopes/local-source';
import { HELP_ARTICLES } from '@/lib/onboarding/help';

type Tree = Record<string, unknown>;

const RAIL_KEYS = new Set([
    ...[...DM_DASHBOARD_SECTIONS, ...PLAYER_DASHBOARD_SECTIONS].map(
        (s) => s.key
    ),
    'overview',
    'journal',
    'world',
    'compendium',
]);

const PLAYER_RAIL_KEYS = new Set([
    ...PLAYER_DASHBOARD_SECTIONS.map((s) => s.key),
    ...PLAYER_LIBRARY_KEYS,
    // only while a battle is running
    'battle',
    'overview',
    'journal',
]);

const expectStrings = (v: unknown, count: number, where: string) => {
    expect(Object.keys(v as Tree), where).toEqual(
        Array.from({ length: count }, (_, k) => `i${k}`)
    );
    for (const item of Object.values(v as Tree))
        expect(typeof item, where).toBe('string');
};

describe('help registry', () => {
    const slugs = HELP_ARTICLES.map((a) => a.slug);

    it('has unique slugs', () => {
        expect(new Set(slugs).size).toBe(slugs.length);
    });

    it('relates only to other existing articles', () => {
        for (const a of HELP_ARTICLES)
            for (const slug of a.related ?? []) {
                expect(slugs, a.slug).toContain(slug);
                expect(slug).not.toBe(a.slug);
            }
    });

    it('opens only campaign rail keys its readers have', () => {
        for (const a of HELP_ARTICLES) {
            if (!a.open || !('rail' in a.open)) continue;

            const { rail } = a.open;

            const byRole =
                typeof rail === 'string'
                    ? { [a.audience === 'player' ? 'player' : 'dm']: rail }
                    : rail;

            if (byRole.dm) expect([...RAIL_KEYS], a.slug).toContain(byRole.dm);

            if (byRole.player)
                expect([...PLAYER_RAIL_KEYS], a.slug).toContain(byRole.player);
        }
    });
});

describe.each(LOCALES)('help skeleton ↔ %s', (locale) => {
    it('ключі JSON збігаються зі скелетом', async () => {
        const json = (await localSource.load(locale, 'help')) as Tree;

        expect(Object.keys(json).sort()).toEqual(
            HELP_ARTICLES.map((a) => a.slug).sort()
        );

        for (const a of HELP_ARTICLES) {
            const node = json[a.slug] as Tree;

            expect(Object.keys(node).sort(), a.slug).toEqual([
                'keywords',
                'sections',
                'summary',
                'title',
            ]);
            expect(typeof node.title, a.slug).toBe('string');
            expect(typeof node.summary, a.slug).toBe('string');
            expect(typeof node.keywords, a.slug).toBe('string');

            const sections = node.sections as Tree;

            expect(Object.keys(sections), a.slug).toEqual(
                a.sections.map((_, i) => `s${i}`)
            );

            a.sections.forEach((s, i) => {
                const sec = sections[`s${i}`] as Tree;

                const where = `${a.slug}/s${i}`;

                expect(Object.keys(sec), where).toEqual([
                    'heading',
                    ...s.blocks.map((_, j) => `b${j}`),
                ]);
                expect(typeof sec.heading, where).toBe('string');

                s.blocks.forEach((b, j) => {
                    const v = sec[`b${j}`];

                    if (b.kind === 'list') {
                        expectStrings(v, b.count, `${where}/b${j}`);
                    } else if (b.kind === 'keys') {
                        expectStrings(v, b.keys.length, `${where}/b${j}`);
                    } else {
                        expect(typeof v, `${where}/b${j}`).toBe('string');
                    }
                });
            });
        }
    });
});
