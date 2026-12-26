import { raceProgression } from './race-slots';

import { ABILITY_KEYS, type AbilityKey } from '@/lib/constants/abilities';
import {
    fullSpellSlots,
    type SpellSlots,
} from '@/systems/d20/rules/hero/spell-slots';
import { applyLevelGain } from '@/systems/d20/rules/level-up/apply-level-gain';
import type { SpellSlotProgression } from '@/types/content/races';

type AbilityScores = Record<AbilityKey, number>;

interface LevelColumnsInput {
    current: AbilityScores & { level: number; spellSlots: unknown };
    data: Partial<AbilityScores> & { level?: number; spellSlots?: SpellSlots };
    campaign: { maxLevel: number };
    race: { spellSlotProgression: unknown } | null;
    rng?: () => number;
}

/** Slots by the table of the race; what was spent stays spent, universal slots are not in the table */
export function tableSlots(
    level: number,
    existing: SpellSlots | null | undefined,
    progression: SpellSlotProgression[] | null,
    maxLevel: number
): SpellSlots {
    const slots: SpellSlots = Object.fromEntries(
        Object.entries(fullSpellSlots(level, progression, maxLevel)).map(
            ([k, v]) => [
                k,
                {
                    max: v.max,
                    current: Math.min(existing?.[k]?.current ?? v.max, v.max),
                },
            ]
        )
    );

    if (existing?.universal?.max !== undefined)
        slots.universal = existing.universal;

    return slots;
}

/** Scores and slots a plain level change brings to a hero without classes, over the values of the body */
export function levelColumns({
    current,
    data,
    campaign,
    race,
    rng,
}: LevelColumnsInput): Partial<AbilityScores> & { spellSlots?: SpellSlots } {
    const level = data.level ?? current.level;

    const existing = (data.spellSlots ?? current.spellSlots) as
        | SpellSlots
        | null
        | undefined;

    if (level > current.level) {
        const scores = Object.fromEntries(
            ABILITY_KEYS.map((k) => [k, data[k] ?? current[k]])
        ) as AbilityScores;

        const gain = applyLevelGain({
            character: { ...scores, spellSlots: existing ?? {} },
            race,
            campaign,
            fromLevel: current.level,
            toLevel: level,
            rng,
        });

        return { ...gain.abilityScores, spellSlots: gain.spellSlots };
    }

    if (level < current.level)
        return {
            spellSlots: tableSlots(
                level,
                existing,
                raceProgression(race),
                campaign.maxLevel
            ),
        };

    return {};
}
