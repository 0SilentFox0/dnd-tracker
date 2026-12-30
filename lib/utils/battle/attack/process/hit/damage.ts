import { BATTLE_CONSTANTS, CombatStatus } from '@/lib/constants/battle';
import { dropBreakOnDamage } from '@/lib/utils/abilities/engine/effects/hp';
import type { AttackKind } from '@/lib/utils/abilities/schema';
import { mitigateBySystem } from '@/lib/utils/battle/damage/system-mitigate';
import { autoUnconscious } from '@/lib/utils/battle/participant/state';
import { applyResistance } from '@/lib/utils/battle/resistance';
import { clamp } from '@/lib/utils/common/clamp';
import type { Rng } from '@/lib/utils/common/rng';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

export function applyDamageToTarget(
    target: BattleParticipant,
    totalFinalDamage: number,
    rules: Ruleset
): BattleParticipant {
    const fromTemp = clamp(totalFinalDamage, 0, target.combatStats.tempHp);

    const currentHp = Math.max(
        BATTLE_CONSTANTS.MIN_DAMAGE,
        target.combatStats.currentHp - (totalFinalDamage - fromTemp)
    );

    return dropBreakOnDamage(
        {
            ...target,
            combatStats: {
                ...target.combatStats,
                tempHp: target.combatStats.tempHp - fromTemp,
                currentHp,
                status:
                    currentHp <= 0 && autoUnconscious(rules)
                        ? CombatStatus.UNCONSCIOUS
                        : target.combatStats.status,
            },
        },
        totalFinalDamage
    );
}

export interface ApplyResistanceForAdditionalResult {
    totalAdditionalDamage: number;
    additionalDamageBreakdown: LogLine[];
    perTurnSpent: boolean;
}

export function applyResistanceForAdditional(
    target: BattleParticipant,
    additionalDamageList: Array<{ type: string; value: number }>,
    dmgMult: number,
    participants: BattleParticipant[] | undefined,
    attackKind: AttackKind | undefined,
    rules: Ruleset,
    carry: {
        rng?: Rng;
        perTurnSpent?: boolean;
        attacker?: BattleParticipant;
    } = {}
): ApplyResistanceForAdditionalResult {
    let totalAdditionalDamage = 0;

    let perTurnSpent = !!carry.perTurnSpent;

    const additionalDamageBreakdown: LogLine[] = [];

    for (const additionalDamage of additionalDamageList) {
        const additionalValue = Math.floor(additionalDamage.value * dmgMult);

        const additionalResistance = applyResistance(
            target,
            additionalValue,
            additionalDamage.type,
            {
                participants: participants ?? [target],
                attackKind,
                rules,
                rng: carry.rng,
                perTurnSpent,
                attacker: carry.attacker,
            }
        );

        perTurnSpent ||= !!additionalResistance.perTurnSpent;

        const mitigated = mitigateBySystem({
            target,
            amount: additionalResistance.finalDamage,
            damageType: additionalDamage.type,
            source: 'extra',
            attacker: carry.attacker,
            rules,
            rng: carry.rng ?? Math.random,
        });

        totalAdditionalDamage += mitigated.amount;
        additionalDamageBreakdown.push(
            ...additionalResistance.breakdown,
            ...mitigated.steps.map((s) => s.label)
        );
    }

    return { totalAdditionalDamage, additionalDamageBreakdown, perTurnSpent };
}
