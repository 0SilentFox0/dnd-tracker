import { type SpellCardModel, spellCardModel } from '@/lib/utils/spells/card-model';
import { readSpellLists } from '@/lib/utils/spells/lists';
import type { SpellMagic } from '@/lib/utils/spells/model/schema';
import type { Spell, SpellGroupRef } from '@/types/content/spells';

/** Row of `GET …/spells?rows=1`: the card of the DM library and what it filters and groups by */
export type SpellListRow = SpellCardModel & {
    lists: string[];
    spellGroup: SpellGroupRef | null;
    /** Only what a price by weight reads */
    casting: { magic: SpellMagic } | null;
};

/** A spell of the client, or a stored row whose JSON columns are not typed yet */
type SpellSource = Pick<Spell, 'id' | 'name' | 'level'> & {
    [K in keyof Spell]?: unknown;
};

export function spellListRow(source: SpellSource): SpellListRow {
    const spell = source as Spell;

    const group = spell.spellGroup;

    const magic = (spell.casting as { magic?: SpellMagic } | null | undefined)
        ?.magic;

    return {
        ...spellCardModel(spell),
        lists: readSpellLists(spell.lists),
        casting: magic ? { magic } : null,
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
