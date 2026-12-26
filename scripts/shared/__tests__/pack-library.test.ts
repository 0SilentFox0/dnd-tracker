import { describe, expect, it } from 'vitest';

import { CONTENT_KINDS } from '@/lib/constants/content/kinds';
import { type Bundle, tableKey } from '@/lib/server/templates/bundle';
import { localizeTemplateBundle } from '@/lib/server/templates/publish/localize-template-bundle';
import type { PackKind } from '@/lib/utils/templates/manifest';
import { packLibrary } from '@/scripts/shared/pack-library';
import { readTranslations } from '@/scripts/templates/lib/i18n/store';
import { JSON_REFS, mapJsonRefs } from '@/scripts/templates/lib/json-refs';

const HEROES = 'heroes-homm';

const heroes = packLibrary(HEROES, 'uk');

const slugsOf = (kind: PackKind) =>
    new Set(heroes.rows(kind).map((row) => row.slug));

describe('packLibrary', () => {
    it.each([
        ['units', 174],
        ['spells', 61],
        ['skills', 146],
    ] as const)('finds all %s by slug and by Ukrainian name', (kind, count) => {
        const rows = heroes.rows(kind);

        expect(rows).toHaveLength(count);

        for (const row of rows) {
            expect(heroes.bySlug(kind, row.slug)).toBe(row);
            expect(heroes.byName(kind, String(row.name))).toBe(row);
            expect(row.name).toMatch(/[а-яіїєґ]/i);
        }
    });

    it('is in English by default', () => {
        const english = packLibrary(HEROES);

        expect(english.bySlug('spells', 'slow').name).toBe('Slow');
        expect(heroes.bySlug('spells', 'slow').name).toBe('Сповільнення');
        expect(english.byName('races', 'Dark Elves').slug).toBe('dark-elves');
        expect(heroes.byName('races', 'Темні ельфи').slug).toBe('dark-elves');
    });

    it('turns names in reference columns into slugs', () => {
        expect(heroes.bySlug('spells', 'slow').groupId).toBe('darkness');
        expect(heroes.bySlug('artifacts', 'armor-of-valor').setId).toBe(
            'set-dawn-regalia'
        );
        expect(
            heroes.bySlug('units', 'necromancers-high-lich').knownSpells
        ).toEqual(['plague', 'forest-rebirth']);

        const races = slugsOf('races');

        for (const { raceId } of heroes.rows('units'))
            if (raceId !== undefined) expect(races).toContain(raceId);
    });

    it('leaves no school name and no unknown row inside JSON columns', () => {
        const groups = slugsOf('spell-groups');

        const known = Object.fromEntries(
            Object.values(JSON_REFS).map((kind) => [kind, slugsOf(kind)])
        );

        const bad: string[] = [];

        const walk = (value: unknown, where: string) => {
            if (!value || typeof value !== 'object') return;

            for (const [key, v] of Object.entries(value)) {
                if (key === 'school' && !groups.has(String(v)))
                    bad.push(`${where}: school ${String(v)}`);

                walk(v, where);
            }
        };

        for (const kind of ['units', 'spells', 'skills', 'artifacts'] as const)
            for (const row of heroes.rows(kind)) {
                walk(row, row.slug);
                mapJsonRefs(row, (ref, slug) => {
                    if (!known[ref].has(slug))
                        bad.push(`${row.slug}: ${ref} ${slug}`);

                    return slug;
                });
            }

        expect(bad).toEqual([]);
    });

    it('translates like a localized copy of the template', () => {
        const english = packLibrary(HEROES);

        const bundle = {
            rules: {},
            ...Object.fromEntries(
                CONTENT_KINDS.map((kind) => [
                    tableKey(kind),
                    english.rows(kind),
                ])
            ),
        } as unknown as Bundle;

        const localized = localizeTemplateBundle(
            bundle,
            readTranslations(HEROES, 'uk')
        ) as unknown as Record<string, unknown>;

        for (const kind of CONTENT_KINDS)
            expect(localized[tableKey(kind)], kind).toEqual(heroes.rows(kind));
    });

    it.each(['srd-5.2', 'grim-d100'])('resolves every reference of %s', (key) =>
        expect(() => packLibrary(key, 'uk')).not.toThrow()
    );

    it('reads a pack once and names what is missing', () => {
        expect(packLibrary(HEROES, 'uk')).toBe(heroes);
        expect(() => heroes.bySlug('spells', 'nope')).toThrow(
            'Pack "heroes-homm" has no spells "nope"'
        );
        expect(() => heroes.byName('units', 'Nobody')).toThrow(/Nobody/);
        expect(() => heroes.bySlug('careers', 'archer')).toThrow(/careers/);
    });
});
