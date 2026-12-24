import { value } from '../characteristics/derive';
import { foldCharacteristics } from '../characteristics/fold';
import {
    type Characteristics,
    readCharacteristics,
} from '../characteristics/keys';
import { editionOf } from '../edition';
import { carriedLoad } from './carried';
import {
    burdenedAgility,
    type BurdenTier,
    burdenTierOf,
    encumbrance,
} from './encumbrance';

import { clamp } from '@/lib/utils/common/clamp';
import type { RuleSystemEquipment } from '@/lib/utils/rules/systems/types';

export const asBurdenTier = (n: number | undefined): BurdenTier =>
    n === 1 || n === 2 || n === 3 ? n : 0;

/** Bakes the Agility penalty of folded characteristics into base/advances so every test and tie-break reads the effective value */
export function applyBurden(
    c: Characteristics,
    tier: BurdenTier
): Characteristics {
    if (tier === 0) return c;

    const target = burdenedAgility(value(c, 'ag'), tier);

    const base = clamp(target - c.advances.ag, 1, 100);

    return {
        ...c,
        base: { ...c.base, ag: base },
        advances: { ...c.advances, ag: target - base },
    };
}

export const wfrpBurden: NonNullable<RuleSystemEquipment['burden']> = ({
    rows,
    specials,
    coins,
    characteristics,
    rules,
}) => {
    if (editionOf(rules).gearModel !== 'canon') return 0;

    return carriedLoad(
        {
            artifacts: rows,
            specials,
            coins,
        },
        foldCharacteristics(readCharacteristics({ characteristics }), rules),
        true
    ).tier;
};

export const wfrpBurdenLoad: NonNullable<RuleSystemEquipment['burdenLoad']> = ({
    rows,
    specials,
    coins,
    characteristics,
    rules,
}) => {
    if (editionOf(rules).gearModel !== 'canon') return undefined;

    const chars = foldCharacteristics(readCharacteristics({ characteristics }), rules);

    const report = carriedLoad(
        { artifacts: rows, specials, coins },
        chars,
        true
    );

    const held = new Set(rows.flatMap((r) => (r.id ? [r.id] : [])));

    const perUse = Object.fromEntries(
        specials.flatMap((s) => {
            if (!s.id || (s.artifactId && held.has(s.artifactId))) return [];

            const enc = encumbrance(
                [{ systemStats: s.systemStats, quantity: 1 }],
                chars,
                { canon: true }
            ).carried;

            return enc > 0 ? [[s.id, enc] as const] : [];
        })
    );

    return Object.keys(perUse).length
        ? { carried: report.carried, limit: report.limit, perUse }
        : undefined;
};

/** Tier of the load once `spent` units per item id are gone */
export function tierAfterSpend(
    load: { carried: number; limit: number; perUse: Record<string, number> },
    spent: Record<string, number>
): BurdenTier {
    const freed = Object.entries(spent).reduce(
        (sum, [id, n]) => sum + (load.perUse[id] ?? 0) * n,
        0
    );

    return burdenTierOf(Math.max(0, load.carried - freed), load.limit);
}
