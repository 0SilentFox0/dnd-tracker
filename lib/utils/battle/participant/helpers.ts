import {
    collectModifiers,
    statWithModifiers,
} from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { withSelf } from '@/lib/utils/abilities/engine/core/participants';
import type { StaticEffect } from '@/lib/utils/abilities/schema';
import { economyOf, spendOwnAction } from '@/lib/utils/battle/economy/access';
import type { ActionUse } from '@/lib/utils/battle/economy/types';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { BattleParticipant } from '@/types/battle';

export function getEffectiveArmorClass(
    p: BattleParticipant,
    participants: BattleParticipant[] = [p],
    extra?: StaticEffect[]
): number {
    return statWithModifiers(
        withSelf(participants, p),
        p.basicInfo.id,
        'armor',
        p.combatStats.armorClass ?? 0,
        { extra }
    );
}

export const applyMainActionUsed = (
    participant: BattleParticipant,
    rules: Ruleset,
    use?: ActionUse
): BattleParticipant =>
    spendOwnAction(participant, { kind: 'main', use }, rules);

export const applyBonusActionUsed = (
    participant: BattleParticipant,
    rules: Ruleset,
    use?: ActionUse
): BattleParticipant =>
    spendOwnAction(participant, { kind: 'minor', use }, rules);

export const grantExtraActions = (
    participant: BattleParticipant,
    n: number,
    rules: Ruleset
): BattleParticipant => economyOf(rules).grant(participant, n);

export function actionsPerTurnPool(
    participant: BattleParticipant,
    participants: BattleParticipant[]
): number {
    return Math.max(
        0,
        Math.floor(
            collectModifiers(
                withSelf(participants, participant),
                participant.basicInfo.id,
                { stat: 'actionsPerTurn' }
            ).flat
        )
    );
}
