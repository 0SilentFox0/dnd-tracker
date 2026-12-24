import { API_ERRORS } from '@/lib/constants/api-errors';
import { reject } from '@/lib/utils/battle/actions/errors';
import { assertAttackAllowed } from '@/lib/utils/battle/attack/assert-allowed';
import { getDisabledAttackKinds } from '@/lib/utils/battle/attack/disabled-attacks';
import { resolveServerAttack } from '@/lib/utils/battle/attack/server-attack';
import { attackReachError } from '@/lib/utils/battle/grid/reach-check';
import {
    type ActionFlow,
    actionReason,
    attackKindOf,
    findParticipant,
    isAttackable,
    isHostile,
    type Ruleset,
} from '@/lib/utils/battle/kit';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle-actions';
import type { BattleMapConfig } from '@/types/battle-grid';

interface LegendaryAttackInput {
    participants: BattleParticipant[];
    actorId: string;
    attackIndex: number;
    targetId: string;
    map: BattleMapConfig | null;
    rules: Ruleset;
    round: number;
    rng: () => number;
    battleId: string;
    sceneState?: SystemSlot;
}

interface LegendaryAttackResult {
    participants: BattleParticipant[];
    action: BattleAction;
    attackName: string;
    sceneState?: SystemSlot;
}

export function legendaryAttack(
    input: LegendaryAttackInput
): LegendaryAttackResult {
    const {
        participants,
        actorId,
        targetId,
        map,
        rules,
        round,
        rng,
        battleId,
    } = input;

    const actor =
        findParticipant(participants, actorId) ??
        reject(API_ERRORS.BATTLE_PARTICIPANT_NOT_IN_BATTLE);

    const attack =
        actor.battleData.attacks[input.attackIndex] ??
        reject(actionReason('noSuchAttack'));

    if (
        attack.hand === 'off' ||
        getDisabledAttackKinds(actor)[attackKindOf(attack.type)]
    )
        return reject(actionReason('attackUnavailable'));

    const target = findParticipant(participants, targetId);

    if (
        !target ||
        !isHostile(map, actor, target) ||
        !isAttackable(target) ||
        target.battleData.reserved
    )
        return reject(actionReason('enemyRequired'));

    assertAttackAllowed(actor, attack, [target], participants);

    const reach = attackReachError(
        map,
        participants,
        actor,
        attack,
        [target],
        rules,
        ruleSystemOf(rules).combat.reach
    );

    if (reach) return reject(reach);

    const flow: ActionFlow = {
        ps: participants,
        messages: [],
        summons: [],
        ctx: { round, rng, map, rules },
        sceneState: input.sceneState,
    };

    const { battleAction } = resolveServerAttack({
        flow,
        attackerId: actorId,
        targetId,
        attack,
        currentRound: round,
        battleId,
        rng,
        label: 'legendary',
    });

    return {
        participants: flow.ps,
        action: battleAction,
        attackName: attack.name,
        sceneState: flow.sceneState,
    };
}
