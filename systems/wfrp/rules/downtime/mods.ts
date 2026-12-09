import { resolveModeSources } from '../percentile/advantage';
import type { TestMode } from '../percentile/resolve';
import { testKeyMatches, type WfrpTestRef } from '../percentile/test-bonus';
import { situationMatches } from '../percentile/test-groups';
import type { Endeavour } from './types';

import {
    WfrpDowntimeModSchema,
    WfrpTestModSchema,
} from '@/systems/wfrp/rules/ability-effects';
import type { Ability } from '@/types/abilities';

export interface DowntimeMods {
    sl: number;
    mode: TestMode;
    difficultyStep: number;
    unitsSl: boolean;
    coins: number;
    /** Criminal income multiplier (Lawless Earner) */
    coinsMult: number;
    altSkills: string[];
    sources: string[];
}

export const NO_DOWNTIME_MODS: DowntimeMods = {
    sl: 0,
    mode: 'normal',
    difficultyStep: 0,
    unitsSl: false,
    coins: 0,
    coinsMult: 1,
    altSkills: [],
    sources: [],
};

/** Passive talent abilities only: `wfrpTestMod` matching the test and `wfrpDowntimeMod` matching the endeavour */
export function downtimeModsOf(
    abilities: readonly Ability[],
    e: Endeavour,
    ref: WfrpTestRef
): DowntimeMods {
    const out: DowntimeMods = { ...NO_DOWNTIME_MODS, altSkills: [] };

    const sources = new Set<string>();

    let advantage = 0;

    let disadvantage = 0;

    for (const ability of abilities) {
        if (ability.trigger.event !== 'passive') continue;

        for (const raw of ability.effects) {
            let used = false;

            const testMod = WfrpTestModSchema.safeParse(raw);

            const downtimeMod = WfrpDowntimeModSchema.safeParse(raw);

            if (testMod.success) {
                const effect = testMod.data;

                if (
                    !testKeyMatches(effect.test, ref) ||
                    !situationMatches(effect.when, ref)
                )
                    continue;

                // No battle participant in downtime: unresolved cast-time values count as 0.
                out.sl += typeof effect.sl === 'number' ? effect.sl : 0;
                out.difficultyStep += effect.difficultyStep ?? 0;

                if (effect.unitsSl) out.unitsSl = true;

                if (effect.advantage === 'advantage') advantage += 1;
                else if (effect.advantage === 'disadvantage') disadvantage += 1;

                used = true;
            } else if (downtimeMod.success) {
                const effect = downtimeMod.data;

                const criminal =
                    e.kind === 'earn' && e.params.criminal === true;

                if (
                    effect.sl === undefined &&
                    !effect.unitsSl &&
                    effect.coins === undefined &&
                    !effect.altSkills &&
                    !(effect.coinsMult && criminal)
                )
                    continue;

                if (effect.endeavour !== 'any' && effect.endeavour !== e.kind)
                    continue;

                if (effect.skill && !testKeyMatches(effect.skill, ref))
                    continue;

                out.sl += effect.sl ?? 0;
                out.coins += effect.coins ?? 0;

                if (effect.coinsMult && criminal)
                    out.coinsMult = Math.max(out.coinsMult, effect.coinsMult);

                if (effect.unitsSl) out.unitsSl = true;

                for (const s of effect.altSkills ?? [])
                    if (!out.altSkills.includes(s)) out.altSkills.push(s);

                used = true;
            }

            if (used && ability.name) sources.add(ability.name);
        }
    }

    const { mode, slMod } = resolveModeSources({ advantage, disadvantage });

    out.mode = mode;
    out.sl += slMod;
    out.sources = [...sources];

    return out;
}

/** Wounds a healing success adds to the bearer: daily recovery and being tended (Fast Mender) */
export const healWoundsOf = (abilities: readonly Ability[] | undefined): number =>
    (abilities ?? []).reduce((sum, ability) => {
        if (ability.trigger.event !== 'passive') return sum;

        return (
            sum +
            ability.effects.reduce((acc, raw) => {
                const m = WfrpDowntimeModSchema.safeParse(raw);

                return acc + (m.success ? (m.data.healWounds ?? 0) : 0);
            }, 0)
        );
    }, 0);
