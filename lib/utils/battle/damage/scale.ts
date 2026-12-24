import { multiplierRow } from './rows';

import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { DamageScaleKind } from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';
import type { DamageRow, DamageStep } from '@/types/battle-actions';

export interface ScaledDamage {
    damage: number;
    multiplier: number;
    /** Absent when nothing was scaled */
    log?: { row: DamageRow; step: DamageStep };
}

export function scaleDamage(
    rules: Pick<Ruleset, 'system'>,
    p: BattleParticipant,
    damage: number,
    kind: DamageScaleKind
): ScaledDamage {
    const scale = ruleSystemOf(rules).combat.damageScale?.(p, damage, kind);

    if (!scale) return { damage, multiplier: 1 };

    const { multiplier } = scale;

    return {
        damage: scale.damage,
        multiplier,
        log: {
            row: multiplierRow(scale.label, multiplier, scale.damage),
            step: {
                label: scale.step,
                side: 'attacker',
                kind: 'multiplier',
                value: multiplier,
                after: scale.damage,
            },
        },
    };
}
