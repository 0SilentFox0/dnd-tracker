import type { Ability } from '@/lib/utils/abilities/schema';
import type { SpellFx } from '@/lib/utils/battle/fx/spells';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { readSpellDefinition } from '@/lib/utils/spells/model/read';
import type { PackKind } from '@/lib/utils/templates/manifest';
import { packLibrary } from '@/scripts/shared/pack-library';
import type { SpellSlotProgression } from '@/types/content/races';

/** Ukrainian rows of the Heroes pack; ids, schools and races are slugs. */
export const HEROES = packLibrary('heroes-homm', 'uk');

export function packSpell(slug: string): CastableSpell {
    const { name, level, groupId, ...rules } = HEROES.bySlug('spells', slug);

    return {
        id: slug,
        name: String(name),
        level: Number(level),
        groupId: typeof groupId === 'string' ? groupId : null,
        definition: readSpellDefinition(rules),
    };
}

const FX_BY_NAME = new Map(
    HEROES.rows('spells').map(({ name, fx }) => [name, fx as SpellFx])
);

/** `fx` column of a spell by its name; a name the pack does not have gives nothing, like a homebrew spell. */
export const packSpellFx = (name: string): SpellFx | undefined =>
    FX_BY_NAME.get(name);

export const packAbilities = (kind: PackKind, slug: string): Ability[] =>
    (HEROES.bySlug(kind, slug).abilities ?? []) as Ability[];

export function packAbility(kind: PackKind, slug: string, id: string): Ability {
    const ability = packAbilities(kind, slug).find((a) => a.id === id);

    if (!ability) throw new Error(`${kind} "${slug}" has no ability "${id}"`);

    return ability;
}

export const packSpellSlots = (race: string) =>
    HEROES.bySlug('races', race).spellSlotProgression as SpellSlotProgression[];
