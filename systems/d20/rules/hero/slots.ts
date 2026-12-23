import type { CharacterFromPrisma } from '@/lib/utils/battle/types/participant';
import { fromJson } from '@/lib/utils/common/json';
import type { HeroBuild, HeroRaceRow } from '@/lib/utils/rules/systems/types';
import { classSpellSlots } from '@/lib/utils/spells/class-slots';
import { calculateSpellSlotsForLevel } from '@/lib/utils/spells/spell-slots';
import type { ResolvedClassEntry } from '@/types/classes';
import type { SpellSlotProgression } from '@/types/races';

const progressionOf = (race: HeroRaceRow | null): SpellSlotProgression[] =>
    Array.isArray(race?.spellSlotProgression)
        ? fromJson<SpellSlotProgression[]>(race.spellSlotProgression)
        : [];

/** Full slots of the hero: from the classes, else the stored ones, else the table of the race */
export function heroSlots(
    character: Pick<CharacterFromPrisma, 'spellSlots' | 'level'>,
    classes: readonly ResolvedClassEntry[],
    race: HeroRaceRow | null
): HeroBuild['slots'] {
    if (classes.length > 0)
        return Object.fromEntries(
            Object.entries(classSpellSlots([...classes])).map(([k, v]) => [
                k,
                { ...v, current: v.max },
            ])
        );

    const stored = (character.spellSlots ?? {}) as Record<
        string,
        { max: number }
    >;

    const source =
        Object.keys(stored).length > 0
            ? stored
            : calculateSpellSlotsForLevel(
                  character.level,
                  20,
                  progressionOf(race)
              );

    return Object.fromEntries(
        Object.entries(source).map(([k, { max }]) => [k, { max, current: max }])
    );
}
