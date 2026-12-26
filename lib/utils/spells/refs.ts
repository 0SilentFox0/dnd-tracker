import { readSpellLists } from '@/lib/utils/spells/lists';
import type { SpellRef } from '@/types/content/spells';
import type { Spell, SpellGroupRef } from '@/types/content/spells';

/** Row of `GET …/spells/refs`: what pickers show and group by */
export interface SpellListRef extends SpellRef {
    spellGroup?: Pick<SpellGroupRef, 'name' | 'icon'>;
}

export function spellListRef({
    id,
    name,
    level,
    icon,
    lists,
    spellGroup,
}: Pick<Spell, 'id' | 'name' | 'level' | 'icon' | 'spellGroup'> & {
    lists?: unknown;
}): SpellListRef {
    return {
        id,
        name,
        level,
        lists: readSpellLists(lists),
        icon,
        ...(spellGroup && {
            spellGroup: { name: spellGroup.name, icon: spellGroup.icon },
        }),
    };
}
