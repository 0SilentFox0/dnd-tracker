import {
    collectModifiers,
    statWithModifiers,
} from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { withSelf } from '@/lib/utils/abilities/engine/core/participants';
import type { StaticEffect } from '@/lib/utils/abilities/schema';
import { spendOwnAction } from '@/lib/utils/battle/economy/access';
import { coreEconomy, withActionPool } from '@/lib/utils/battle/economy/core';
import type { ActionCost, ActionUse } from '@/lib/utils/battle/economy/types';
import { endOwnActionStates } from '@/lib/utils/battle/participant/own-action';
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

/** `rules` is optional only until every caller passes it */
function applyOwnAction(
    participant: BattleParticipant,
    cost: ActionCost,
    rules: Ruleset | undefined
): BattleParticipant {
    return rules
        ? spendOwnAction(participant, cost, rules)
        : endOwnActionStates(coreEconomy.spend(participant, cost));
}

export function applyMainActionUsed(
    participant: BattleParticipant,
    rules?: Ruleset,
    use?: ActionUse
): BattleParticipant {
    return applyOwnAction(participant, { kind: 'main', use }, rules);
}

export function applyBonusActionUsed(
    participant: BattleParticipant,
    rules?: Ruleset,
    use?: ActionUse
): BattleParticipant {
    return applyOwnAction(participant, { kind: 'minor', use }, rules);
}

export function grantExtraActions(
    participant: BattleParticipant,
    n: number
): BattleParticipant {
    return coreEconomy.grant(participant, n);
}

export function setExtraActionPool(
    participant: BattleParticipant,
    n: number
): BattleParticipant {
    return withActionPool(participant, n);
}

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
