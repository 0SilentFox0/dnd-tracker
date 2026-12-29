import type { groupSpellsBySchool } from '@/lib/utils/spells/group-by-school';
import type { BookSpell } from '@/types/content/spells';

export type SpellSchoolGroup = ReturnType<typeof groupSpellsBySchool>[number];

export type SpellBookRow =
    | { kind: 'school'; group: SpellSchoolGroup }
    | { kind: 'spell'; spell: BookSpell; group: SpellSchoolGroup };

/** Fixed heights of the list rows, the same as their classes */
export const SPELL_ROW = { wide: 84, narrow: 72, school: 40 } as const;

/**
 * Cuts the list into pages of `height`. A school that goes on to a new page repeats its heading
 * there; `heading: 0` means no headings. An unmeasured height gives one page.
 */
export function paginateSpells(
    groups: readonly SpellSchoolGroup[],
    opts: { height: number; row: number; heading: number }
): SpellBookRow[][] {
    const { height, row, heading } = opts;

    const limit = height > 0 ? height : Infinity;

    const pages: SpellBookRow[][] = [];

    let page: SpellBookRow[] = [];

    let used = 0;

    for (const group of groups) {
        let headed = false;

        for (const spell of group.spells) {
            const need = row + (headed ? 0 : heading);

            if (page.length && used + need > limit) {
                pages.push(page);
                page = [];
                used = 0;
                headed = false;
            }

            if (!headed) {
                if (heading) page.push({ kind: 'school', group });

                used += heading;
                headed = true;
            }

            page.push({ kind: 'spell', spell, group });
            used += row;
        }
    }

    if (page.length) pages.push(page);

    return pages;
}
