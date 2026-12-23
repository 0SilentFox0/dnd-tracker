import { type AttackRequest, validateAttackRequest } from './request';
import { resolveAttackTargets } from './targets';

import { findFlagsMany } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { withSelf } from '@/lib/utils/abilities/engine/core/participants';
import { damageDiceSlots } from '@/lib/utils/battle/damage/attack-parts';
import type { Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

export interface PhasePlanInput {
    battle: {
        initiativeOrder: BattleParticipant[];
        currentRound: number;
        currentTurnIndex: number;
    };
    data: AttackRequest;
    userId: string;
    isDM: boolean;
    map?: BattleMapConfig | null;
    rules: Ruleset;
}

export function planPhase(input: PhasePlanInput) {
    const { battle, data, isDM, userId } = input;

    const initiativeOrder = battle.initiativeOrder;

    const request = validateAttackRequest(
        {
            participants: initiativeOrder,
            scene: { turnIndex: battle.currentTurnIndex },
            userId,
            isDM,
        },
        data,
        input.rules,
        input.map
    );

    const { attacker, attack, chosenTargets, targetIds } = request;

    const flags = findFlagsMany(
        withSelf(initiativeOrder, attacker),
        attacker.basicInfo.id,
        [
            'attackHitsAllEnemies',
            'piercingShot',
            'multiTargetFalloff',
            'chainShot',
        ]
    );

    const resolved = resolveAttackTargets({
        order: initiativeOrder,
        attacker,
        attack,
        chosen: chosenTargets,
        targetIds,
        map: input.map,
        flags,
        rules: input.rules,
    });

    const { targets, expanded, volley, chain } = resolved;

    const masteries = ruleSystemOf(input.rules).combat.attack?.masteries;

    const cleavable =
        !!masteries?.cleave(attacker, attack, battle.currentRound);

    return {
        request,
        ...resolved,
        cleavable,
        slots: damageDiceSlots(attacker, attack, input.rules),
        pooled: !(
            (volley && (targets.length > 1 || expanded)) ||
            chain ||
            cleavable
        ),
    };
}

export type PhasePlan = ReturnType<typeof planPhase>;
