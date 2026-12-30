import type { groupSpellsBySchool } from '@/lib/utils/spells/group-by-school';
import type { BookSpell } from '@/types/content/spells';

export type SpellSchoolGroup = ReturnType<typeof groupSpellsBySchool>[number];

export type SpellBookRow =
    | { kind: 'school'; group: SpellSchoolGroup }
    | { kind: 'spell'; spell: BookSpell; group: SpellSchoolGroup };

/** Fixed row and heading heights: pages are counted by them, the list renders with them */
export const SPELL_ROW = {
    wide: 84,
    narrow: 72,
    school: 40,
    compact: { row: 64, heading: 36 },
    low: { row: 48, heading: 28 },
} as const;

export interface SpellListMetrics {
    row: number;
    heading: number;
    columns: 1 | 2;
}

/** By the room for the rows; unmeasured (0) is the regular look */
export function spellListMetrics(
    room: { height: number; width: number },
    wide: boolean
): SpellListMetrics {
    const { height, width } = room;

    const columns = height > 0 && height < 360 && width >= 520 ? 2 : 1;

    if (height > 0 && height < 300) return { ...SPELL_ROW.low, columns };

    if (height > 0 && height < 560) return { ...SPELL_ROW.compact, columns };

    return {
        row: wide ? SPELL_ROW.wide : SPELL_ROW.narrow,
        heading: SPELL_ROW.school,
        columns,
    };
}

/**
 * Cuts the list into pages of `height`. A school that goes on to a new page repeats its heading
 * there; `heading: 0` means no headings, `columns` spells share a row. An unmeasured height gives one page.
 */
export function paginateSpells(
    groups: readonly SpellSchoolGroup[],
    opts: { height: number; row: number; heading: number; columns?: number }
): SpellBookRow[][] {
    const { height, row, heading, columns = 1 } = opts;

    const limit = height > 0 ? height : Infinity;

    const pages: SpellBookRow[][] = [];

    let page: SpellBookRow[] = [];

    let used = 0;

    for (const group of groups) {
        let headed = false;

        let cell = 0;

        for (const spell of group.spells) {
            const need = (cell ? 0 : row) + (headed ? 0 : heading);

            if (page.length && used + need > limit) {
                pages.push(page);
                page = [];
                used = 0;
                headed = false;
                cell = 0;
            }

            if (!headed) {
                if (heading) page.push({ kind: 'school', group });

                used += heading;
                headed = true;
            }

            page.push({ kind: 'spell', spell, group });

            if (!cell) used += row;

            cell = (cell + 1) % columns;
        }
    }

    if (page.length) pages.push(page);

    return pages;
}
