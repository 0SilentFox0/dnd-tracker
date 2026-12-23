import { readSpellLists } from '@/lib/utils/characters/choices/read';
import type { SpellRef } from '@/types/choices';
import type { Spell, SpellGroupRef } from '@/types/spells';

/** Row of `GET …/spells/refs`: what pickers show and group by */
export interface SpellListRef extends SpellRef {
    spellGroup?: Pick<SpellGroupRef, 'name' | 'icon'>;
}

export function spellListRef({
    id,
    name,
    level,
    lists,
    spellGroup,
}: Pick<Spell, 'id' | 'name' | 'level' | 'spellGroup'> & {
    lists?: unknown;
}): SpellListRef {
    return {
        id,
        name,
        level,
        lists: readSpellLists(lists),
        ...(spellGroup && {
            spellGroup: { name: spellGroup.name, icon: spellGroup.icon },
        }),
    };
}
