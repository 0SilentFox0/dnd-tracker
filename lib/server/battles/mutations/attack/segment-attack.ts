import { assertAmmo, type AttackBody, ATTACKER_TEXTS } from './attack-input';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { replaceParticipant } from '@/lib/utils/abilities/engine/core/participants';
import { spendAmmo } from '@/lib/utils/battle/ammo';
import { spendAttack } from '@/lib/utils/battle/attack/attacks-left';
import {
    assertMainHandAvailable,
    assertMainHandWeapon,
    requestedAttack,
} from '@/lib/utils/battle/attack-phase/request';
import { requireActor } from '@/lib/utils/battle/common/control';
import { segmentReachError } from '@/lib/utils/battle/grid';
import { attackSegment } from '@/lib/utils/battle/grid/obstacles/wall-segments';
import { lineText } from '@/lib/utils/battle/log/lines';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { battleActionToEvent, systemEvent } from '@/lib/utils/battle/store';
import { ruleErrorOf } from '@/lib/utils/battle/store/errors';
import { REJECT } from '@/lib/utils/battle/store/reject';
import { advanceTurn, assertCanAct } from '@/lib/utils/battle/turn';
import { planHolds } from '@/lib/utils/battle/turn/victory/victory';
import { rngOf } from '@/lib/utils/common/rng';
import { ruleSystemOf } from '@/lib/utils/rules/systems';

export function attackSegmentMutation(
    ctx: BattleMutationContext,
    data: Omit<AttackBody, 'endTurn' | 'targetSegmentId'> & {
        targetSegmentId: string;
    },
    endTurn: boolean,
    serverRolls: boolean | undefined
): MutationResult {
    const serverRoll = !!serverRolls || !!data.serverRoll;

    if (
        data.d20Roll != null &&
        data.d20Roll > ruleSystemOf(ctx.meta.rules).combat.dice
    )
        throw ruleErrorOf('invalid_dice', API_ERRORS.ROLL_OUT_OF_RANGE);

    if (!serverRoll && data.d20Roll == null)
        throw ruleErrorOf('action_rejected', REJECT.rollRequired);

    const attacker = requireActor(
        { ...ctx, scene: { turnIndex: ctx.scene.turnIndex } },
        data.attackerId,
        ATTACKER_TEXTS
    );

    const attack = requestedAttack(attacker, data, ctx.meta.rules);

    assertMainHandAvailable(attacker, attack, ctx.meta.rules);

    if (!attack) throw ruleErrorOf('action_rejected', REJECT.noAttackAvailable);

    assertMainHandWeapon(attack);

    const { map } = ctx.meta;

    const segment = map?.wallSegments?.[data.targetSegmentId];

    if (!map || !segment)
        throw ruleErrorOf('action_rejected', API_ERRORS.SEGMENT_NOT_FOUND);

    if (
        ruleSystemOf(ctx.meta.rules).combat.attackBlocked?.(
            attacker,
            attack,
            ctx.meta.rules
        )
    )
        throw ruleErrorOf('action_rejected', API_ERRORS.ATTACK_HAND_DISABLED);

    const reach = segmentReachError(
        map,
        attacker,
        attack,
        segment.cells,
        ctx.meta.rules
    );

    if (reach) throw ruleErrorOf('action_rejected', reach);

    assertAmmo(attacker, attack);
    assertCanAct(ctx, data.attackerId);

    const rng = rngOf(ctx);

    const out = attackSegment({
        map,
        attacker,
        attack,
        segmentId: data.targetSegmentId,
        rng,
        rules: ctx.meta.rules,
        d20: serverRoll ? undefined : data.d20Roll,
    });

    const order = replaceParticipant(
        ctx.participants,
        spendAmmo(
            spendAttack(attacker, ctx.participants, attack, ctx.meta.rules),
            attack
        )
    );

    const events = [systemEvent(ctx.scene.round, lineText(out.log, ' | '))];

    if (!endTurn)
        return {
            participants: order,
            pending: ctx.pending,
            events,
            scene: { map: out.map },
        };

    const advanced = advanceTurn({
        participants: order,
        pending: ctx.pending,
        scene: ctx.scene,
        rng,
        map: out.map,
        rules: ctx.meta.rules,
        hold: planHolds(ctx.meta.plan),
    });

    return {
        participants: advanced.participants,
        pending: advanced.pending,
        scene: { map: out.map, ...advanced.scene },
        events: [...events, ...advanced.actions.map(battleActionToEvent)],
    };
}
