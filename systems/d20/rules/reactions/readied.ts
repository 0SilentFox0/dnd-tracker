import { D20_REACH } from '../attack/ability';
import { pickMeleeAttack, reactionBlocker } from './reaction';

import {
    type ActionFlow,
    actionReason,
    attackKindOf,
    economyOf,
    findParticipant,
    isAttackable,
    isHostile,
    replaceParticipant,
    type RunCoreActionInput,
    type RunCoreActionResult,
} from '@/lib/utils/battle/kit';
import { assertAttackAllowed } from '@/lib/utils/systems-kit/battle';
import { getDisabledAttackKinds } from '@/lib/utils/systems-kit/battle';
import { attackReachError } from '@/lib/utils/systems-kit/battle';
import { reject } from '@/systems/d20/rules/actions/errors';
import type { BattleParticipant } from '@/types/battle';

export function readiedAttack(
    input: RunCoreActionInput,
    actor: BattleParticipant,
    targetId: string
): RunCoreActionResult {
    const { participants, map, round, rng, rules } = input;

    if (!actor.battleData.readied)
        return reject(actionReason('readiedMissing'));

    const blocker = reactionBlocker(actor, rules);

    if (blocker) return reject(blocker);

    const target = findParticipant(participants, targetId);

    if (!target || !isHostile(map, actor, target) || !isAttackable(target))
        return reject(actionReason('enemyRequired'));

    const disabled = getDisabledAttackKinds(actor);

    const attack =
        pickMeleeAttack(actor) ??
        actor.battleData.attacks.find(
            (a) => a.hand !== 'off' && !disabled[attackKindOf(a.type)]
        );

    if (!attack) return reject(actionReason('noAttack'));

    assertAttackAllowed(actor, attack, [target], participants);

    const reach = attackReachError(
        map,
        participants,
        actor,
        attack,
        [target],
        rules,
        D20_REACH
    );

    if (reach) return reject(reach);

    const flow: ActionFlow = {
        ps: participants,
        messages: [],
        summons: [],
        ctx: { round, rng, map, rules },
        sceneState: input.sceneState,
    };

    const { battleAction } = input.strike({
        flow,
        attackerId: actor.basicInfo.id,
        targetId,
        attack,
        currentRound: round,
        battleId: input.battleId,
        rng,
        label: 'readied',
    });

    const fresh = findParticipant(flow.ps, actor.basicInfo.id) ?? actor;

    const spent = economyOf(rules).spend(
        {
            ...fresh,
            battleData: { ...fresh.battleData, readied: undefined },
        },
        { kind: 'reaction' },
        rules
    );

    return {
        participants: replaceParticipant(flow.ps, spent),
        messages: [],
        actions: [battleAction],
        sceneState: flow.sceneState,
    };
}
