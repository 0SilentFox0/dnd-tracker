import type { PartyPower } from './party-power';
import type { UnitStats } from './stats';

import {
    HERO_EDGE,
    HIGH_LEVEL_DPR_BOOST,
    HIGH_LEVEL_FROM,
    HIGH_LEVEL_HP_BOOST,
    HIGH_LEVEL_MAX_STEPS,
    HIGH_LEVEL_SPAN,
    HIT_RATE,
    SCALE_MAX,
    SCALE_MIN,
    TARGET_ROUNDS,
    TIER_CEILING_QUANTILE,
} from '@/lib/constants/battle-balance';
import { clamp } from '@/lib/utils/common/clamp';

export interface UnitScale {
    hpMult: number;
    dmgMult: number;
}

export interface Power {
    hp: number;
    dpr: number;
}

export type TierCeilings = Map<number, Power>;

const clampScale = (x: number) => clamp(x, SCALE_MIN, SCALE_MAX);

function highLevelSteps(heroLevel: number | undefined): number {
    if (heroLevel === undefined) return 0;

    return clamp((heroLevel - HIGH_LEVEL_FROM) / HIGH_LEVEL_SPAN, 0, HIGH_LEVEL_MAX_STEPS);
}

export function targetEnemyPower(party: PartyPower): Power {
    const t = highLevelSteps(party.heroLevel);

    return {
        hp:
            party.dpr *
            HIT_RATE *
            TARGET_ROUNDS *
            (1 + HIGH_LEVEL_HP_BOOST * t),
        dpr:
            ((HERO_EDGE * party.hp) / TARGET_ROUNDS) *
            (1 + HIGH_LEVEL_DPR_BOOST * t),
    };
}

const lowerQuantile = (values: number[]) =>
    [...values].sort((a, b) => a - b)[
        Math.floor((values.length - 1) * TIER_CEILING_QUANTILE)
    ];

export function weakestPerTier(library: UnitStats[]): TierCeilings {
    const byTier = new Map<number, UnitStats[]>();

    for (const u of library) {
        if (u.hp <= 0 || u.dpr <= 0 || u.summon) continue;

        byTier.set(u.level, [...(byTier.get(u.level) ?? []), u]);
    }

    return new Map(
        [...byTier].map(([tier, units]) => [
            tier,
            {
                hp: lowerQuantile(units.map((u) => u.hp)),
                dpr: lowerQuantile(units.map((u) => u.dpr)),
            },
        ])
    );
}

function ceilingFor(tier: number, weakest: TierCeilings): Power | null {
    let next: number | null = null;

    for (const t of weakest.keys())
        if (t > tier && (next === null || t < next)) next = t;

    return next === null ? null : (weakest.get(next) ?? null);
}

function cappedScale(
    scale: number,
    unitValue: number,
    ceilValue: number | undefined
): number {
    if (scale <= 1 || ceilValue === undefined || unitValue <= 0) return scale;

    return clamp(ceilValue / unitValue, 1, scale);
}

export interface Entry {
    unit: UnitStats;
    quantity: number;
}

export function scaleEntries(
    target: Power,
    entries: Entry[],
    weakest: TierCeilings
) {
    const base = entries.reduce<Power>(
        (a, e) => ({
            hp: a.hp + e.unit.hp * e.quantity,
            dpr: a.dpr + e.unit.dpr * e.quantity,
        }),
        { hp: 0, dpr: 0 }
    );

    const hpScale = base.hp > 0 ? clampScale(target.hp / base.hp) : 1;

    const dmgScale = base.dpr > 0 ? clampScale(target.dpr / base.dpr) : 1;

    const units: Record<string, UnitScale> = {};

    const reached: Power = { hp: 0, dpr: 0 };

    for (const { unit, quantity } of entries) {
        const ceil = ceilingFor(unit.level, weakest) ?? undefined;

        const hpMult = cappedScale(hpScale, unit.hp, ceil?.hp);

        const dmgMult = cappedScale(dmgScale, unit.dpr, ceil?.dpr);

        units[unit.unitId] = { hpMult, dmgMult };
        reached.hp += unit.hp * hpMult * quantity;
        reached.dpr += unit.dpr * dmgMult * quantity;
    }

    return { base, hpScale, dmgScale, units, reached };
}
