import {
    CORRUPTION_TEST_DIFFICULTY,
    EXPOSURE_POINTS,
    type ExposureDegree,
    type ExposureSkill,
} from './constants';

import type { Rng } from '@/lib/utils/common/rng';
import {
    type Characteristics,
    DIFFICULTY_SL,
    editionOf,
    foldCharacteristics,
    resolvePercentileTest,
    skillTarget,
    testKeyMatches,
    type TestOutcome,
    value,
    WFRP_TEST_GROUPS,
    type WfrpRulesRef,
    type WfrpTestRef,
} from '@/systems/wfrp/rules/public';
import type { Ability } from '@/types/abilities';
import type { ActiveEffect } from '@/types/battle';

export type ExposureInput = {
    characteristics: Characteristics;
    rules?: WfrpRulesRef;
    degree: ExposureDegree;
    skill: ExposureSkill;
    rng: Rng;
    presetRoll?: number;
    /** sheet effects of the character: `corruption`-group test mods add SL */
    effects?: readonly ActiveEffect[];
    /** The hero's talent abilities: their test mods add SL too */
    abilities?: readonly TalentAbility[];
};

export type ExposurePlan = { points: number; test: TestOutcome };

const FALLBACK = { endurance: 't', cool: 'wp' } as const;

type TalentAbility = Pick<Ability, 'trigger' | 'effects' | 'condition'>;

/** SL the hero's sheet effects and passive talents give a test made outside battle */
export function sheetTestSl(
    ref: WfrpTestRef,
    effects: readonly ActiveEffect[] = [],
    abilities: readonly TalentAbility[] = []
): number {
    return [
        ...effects.flatMap((a) => a.abilityEffects ?? []),
        ...abilities.flatMap((a) =>
            a.trigger.event === 'passive' && !a.condition ? a.effects : []
        ),
    ].reduce(
        (sum, e) =>
            e.kind === 'wfrpTestMod' &&
            (!('target' in e) || !e.target || e.target === 'self') &&
            typeof e.sl === 'number' &&
            testKeyMatches(String(e.test), ref)
                ? sum + e.sl
                : sum,
        0
    );
}

export function planExposureTest({
    characteristics,
    rules,
    degree,
    skill,
    rng,
    presetRoll,
    effects,
    abilities,
}: ExposureInput): ExposurePlan {
    const c = foldCharacteristics(characteristics, rules);

    const target = skillTarget(c, skill)?.target ?? value(c, FALLBACK[skill]);

    const r = resolvePercentileTest({
        target,
        slModifier:
            DIFFICULTY_SL[CORRUPTION_TEST_DIFFICULTY] +
            sheetTestSl(
                {
                    skill,
                    characteristic: FALLBACK[skill],
                    groups: [WFRP_TEST_GROUPS.corruption],
                },
                effects,
                abilities
            ),
        slModel: editionOf(rules).slModel,
        doubles: false,
        mode: 'normal',
        rng,
        presetRoll,
    });

    const table = EXPOSURE_POINTS[degree];

    const passed = r.outcome === 'success' || r.outcome === 'critical';

    const points = passed
        ? (table.bySl.find((b) => r.sl >= b.minSl)?.points ?? 0)
        : table.failure;

    return {
        points,
        test: { roll: r.roll, target: r.target, sl: r.sl, outcome: r.outcome },
    };
}
