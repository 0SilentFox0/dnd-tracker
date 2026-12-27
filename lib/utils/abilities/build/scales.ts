import { resolveAbilities } from './resolve';

import { readResources } from '@/lib/utils/characters/resources/schema';
import { clamp } from '@/lib/utils/common/clamp';
import { readyScaleNameRef } from '@/lib/utils/rules/scales/label';
import { ownStart } from '@/lib/utils/rules/scales/own-start';
import type { Scale, ScaleThreshold } from '@/lib/utils/rules/scales/schema';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { DerivedAbility, ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';
import type { ScaleState } from '@/types/battle/scales';

export type ScaleOwner = 'heroes' | 'units';

export interface ScaleRow {
    characteristics?: unknown;
    resources?: unknown;
}

const scalesFor = (rules: Pick<Ruleset, 'scales'>, who: ScaleOwner) =>
    rules.scales.list.filter(
        (s) => s.enabled && (s.appliesTo === 'all' || s.appliesTo === who)
    );

function thresholdAbility(
    scale: Scale,
    { id, name, when, value, effects }: ScaleThreshold
): DerivedAbility {
    const reached = (from: number) =>
        ({
            type: 'scaleAtLeast',
            who: 'self',
            scale: scale.id,
            value: from,
        }) as const;

    return {
        id,
        name,
        trigger: { event: 'passive' },
        condition:
            when === 'atLeast'
                ? reached(value)
                : { type: 'not', condition: reached(value + 1) },
        effects,
    };
}

/** Thresholds of the campaign scales as passive abilities */
export function scaleAbilities(
    rules: Pick<Ruleset, 'scales'>,
    who: ScaleOwner
): ResolvedAbility[] {
    return scalesFor(rules, who).flatMap((scale) => {
        const names =
            scale.name || !scale.ready
                ? { name: scale.name }
                : { name: scale.ready, label: readyScaleNameRef(scale.ready) };

        return resolveAbilities(
            { type: 'scale', id: scale.id, ...names },
            scale.thresholds
                .filter((t) => t.effects.length > 0)
                .map((t) => ({
                    ...thresholdAbility(scale, t),
                    // the player reads it in the breakdown of a number and knows the scale only by name
                    ...(scale.visibleTo === 'dm' && names),
                }))
        );
    });
}

/** Puts the scales of the row on the participant; call before `bakePassives` */
export function withScales(
    p: BattleParticipant,
    row: ScaleRow,
    rules: Pick<Ruleset, 'scales'>,
    who: ScaleOwner
): BattleParticipant {
    const list = scalesFor(rules, who);

    if (!list.length) return p;

    const kept = readResources(row.resources).scales;

    const states = list.map((scale) => {
        const { id, min, max, keep } = scale;

        const value =
            (keep === 'always' ? kept?.[id] : undefined) ??
            ownStart(scale, row.characteristics);

        const state: ScaleState = { value: clamp(value, min, max), min, max };

        return [id, state] as const;
    });

    return {
        ...p,
        battleData: { ...p.battleData, scales: Object.fromEntries(states) },
    };
}
