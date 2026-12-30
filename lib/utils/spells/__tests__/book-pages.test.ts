import { describe, expect, it } from 'vitest';

import {
    paginateSpells,
    SPELL_ROW,
    spellListMetrics,
    type SpellSchoolGroup,
} from '@/lib/utils/spells/book-pages';

const group = (name: string, count: number) =>
    ({
        name,
        spells: Array.from({ length: count }, (_, i) => ({
            id: `${name}${i}`,
            name: `${name} ${i}`,
            level: 1,
        })),
    }) as SpellSchoolGroup;

const opts = { height: 400, row: SPELL_ROW.wide, heading: SPELL_ROW.school };

const spellIds = (pages: ReturnType<typeof paginateSpells>) =>
    pages.flat().flatMap((r) => (r.kind === 'spell' ? [r.spell.id] : []));

describe('paginateSpells', () => {
    it('puts each of 30 spells on exactly one page, none higher than the page', () => {
        const pages = paginateSpells([group('a', 17), group('b', 13)], opts);

        expect(pages.length).toBeGreaterThan(1);
        expect(new Set(spellIds(pages)).size).toBe(30);
        expect(spellIds(pages)).toHaveLength(30);

        for (const page of pages) {
            const height = page.reduce(
                (sum, r) =>
                    sum + (r.kind === 'spell' ? opts.row : opts.heading),
                0
            );

            expect(height).toBeLessThanOrEqual(opts.height);
        }
    });

    it('repeats the heading of a school on the page it goes on to', () => {
        const [first, second] = paginateSpells([group('a', 6)], opts);

        expect(first[0].kind).toBe('school');
        expect(second[0].kind).toBe('school');
    });

    it('keeps one spell per page on a tiny page and one page when unmeasured', () => {
        const tiny = paginateSpells([group('a', 3)], { ...opts, height: 10 });

        expect(tiny).toHaveLength(3);
        expect(
            paginateSpells([group('a', 30)], { ...opts, height: 0 })
        ).toHaveLength(1);
    });

    it('has no headings for a single school view', () => {
        const [page] = paginateSpells([group('a', 2)], {
            ...opts,
            heading: 0,
        });

        expect(page.every((r) => r.kind === 'spell')).toBe(true);
    });

    it('shares a row between two columns and fits more spells on a page', () => {
        const two = { height: 172, row: 48, heading: 28, columns: 2 };

        const [first] = paginateSpells([group('a', 9)], two);

        expect(spellIds([first])).toHaveLength(6);
    });

    it('starts a new school on a new row', () => {
        const two = { height: 152, row: 48, heading: 28, columns: 2 };

        const pages = paginateSpells([group('a', 1), group('b', 1)], two);

        expect(pages).toHaveLength(1);
        expect(pages[0]).toHaveLength(4);
    });
});

describe('spellListMetrics', () => {
    it('shrinks rows with the room and goes to two columns when wide and low', () => {
        expect(spellListMetrics({ height: 250, width: 600 }, false)).toEqual({
            ...SPELL_ROW.low,
            columns: 2,
        });
        expect(spellListMetrics({ height: 430, width: 500 }, true)).toEqual({
            ...SPELL_ROW.compact,
            columns: 1,
        });
        expect(spellListMetrics({ height: 700, width: 500 }, true).row).toBe(
            SPELL_ROW.wide
        );
        expect(spellListMetrics({ height: 0, width: 0 }, false).row).toBe(
            SPELL_ROW.narrow
        );
    });
});
