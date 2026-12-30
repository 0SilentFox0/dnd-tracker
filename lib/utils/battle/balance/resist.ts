import {
    applyAuraZone,
    areaAuras,
} from '@/lib/utils/abilities/engine/effects/area-aura';
import { getCombinedResistancePercent } from '@/lib/utils/battle/resistance';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { damageTypesOf } from '@/lib/utils/rules/systems/damage-types';
import type { BattleParticipant } from '@/types/battle';

export const SPELL_DAMAGE_KEY = 'spell';

const WEAPON_KINDS = ['melee', 'ranged'] as const;

const damageTypeIds = (rules: Ruleset) => [
    ...damageTypesOf(rules.system).map((type) => type.id),
    'physical',
];

export const damageKey = (attackKind: string, damageType: string | undefined) =>
    `${attackKind}:${damageType || 'physical'}`;

/** Non-zero resistance percents (negative = vulnerability) as the engine reads them: `melee:piercing`, `ranged:fire`, …, and `spell` for spell damage. */
export function unitResistances(
    unit: BattleParticipant,
    rules: Ruleset
): Record<string, number> {
    const p = areaAuras(unit)
        .filter((a) => a.target === 'nearbyAllies')
        .reduce(
            (acc, a) => applyAuraZone([acc], acc, a, [acc.basicInfo.id], 0)[0],
            unit
        );

    const out: Record<string, number> = {};

    const types = damageTypeIds(rules);

    for (const kind of WEAPON_KINDS) {
        for (const type of types) {
            const percent = getCombinedResistancePercent(p, type, {
                attackKind: kind,
                rules,
            });

            if (percent !== 0) out[damageKey(kind, type)] = percent;
        }
    }

    const spell = getCombinedResistancePercent(p, SPELL_DAMAGE_KEY, {
        fromSpell: true,
        rules,
    });

    if (spell !== 0) out[SPELL_DAMAGE_KEY] = spell;

    return out;
}

export function spellResistances(
    p: BattleParticipant,
    rules: Ruleset
): Record<string, number> {
    const out: Record<string, number> = {};

    for (const type of [...damageTypeIds(rules), 'magic']) {
        const percent = getCombinedResistancePercent(p, type, {
            fromSpell: true,
            rules,
        });

        if (percent !== 0) out[type] = percent;
    }

    return out;
}
