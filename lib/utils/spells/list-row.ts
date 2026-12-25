import { readSpellLists } from '@/lib/utils/characters/choices/read';
import { type SpellCardModel, spellCardModel } from '@/lib/utils/spells/card-model';
import type { Spell, SpellGroupRef } from '@/types/spells';

/** Row of `GET …/spells?rows=1`: the card of the DM library and what it filters and groups by */
export type SpellListRow = SpellCardModel & {
    lists: string[];
    spellGroup: SpellGroupRef | null;
};

/** A spell of the client, or a stored row whose JSON columns are not typed yet */
type SpellSource = Pick<Spell, 'id' | 'name' | 'level'> & {
    [K in keyof Spell]?: unknown;
};

export function spellListRow(source: SpellSource): SpellListRow {
    const spell = source as Spell;

    const group = spell.spellGroup;

    return {
        ...spellCardModel(spell),
        lists: readSpellLists(spell.lists),
        spellGroup: group
            ? {
                  id: group.id,
                  name: group.name,
                  color: group.color,
                  icon: group.icon,
              }
            : null,
    };
}
