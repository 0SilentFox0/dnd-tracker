import { byName } from '@/lib/utils/common/format/text';
import type { BookSpell } from '@/types/content/spells';

export function groupSpellsByLevel(
    spells: BookSpell[]
): Record<number, BookSpell[]> {
    const map: Record<number, BookSpell[]> = {
        0: [],
        1: [],
        2: [],
        3: [],
        4: [],
        5: [],
    };

    for (const s of spells) (map[s.level] ??= []).push(s);

    for (const list of Object.values(map)) list.sort(byName);

    return map;
}

export const levelsWithSpells = (byLevel: Record<number, BookSpell[]>) =>
    Object.keys(byLevel)
        .map(Number)
        .filter((l) => byLevel[l].length > 0);
