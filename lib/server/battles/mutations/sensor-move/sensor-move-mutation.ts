import type { z } from 'zod';

import { API_ERRORS } from '@/lib/constants/api-errors';
import type { sensorMoveSchema } from '@/lib/schemas/battle/sensors';
import { findParticipant } from '@/lib/utils/abilities/engine/core/participants';
import {
    controls,
    currentOf,
    isCorrection,
} from '@/lib/utils/battle/common/control';
import { costOfControl } from '@/lib/utils/battle/economy/costs';
import { moveSensor } from '@/lib/utils/battle/fog/sensor-move';
import { lineText } from '@/lib/utils/battle/log/lines';
import {
    fallsInMain,
    restrictedActionBlock,
} from '@/lib/utils/battle/participant/restricted-actions';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import {
    BattleAccessError,
    BattleRuleError,
    systemEvent,
} from '@/lib/utils/battle/store';
import { ruleErrorOf } from '@/lib/utils/battle/store/errors';
import { assertCanAct } from '@/lib/utils/battle/turn';

export type SensorMoveBody = z.infer<typeof sensorMoveSchema>;

export function sensorMoveMutation(
    ctx: BattleMutationContext,
    data: SensorMoveBody
): MutationResult {
    const map = ctx.meta.map;

    if (!map)
        throw new BattleRuleError('action_rejected', API_ERRORS.BATTLE_NO_MAP);

    const sensor = map.sensors?.[data.sensorId];

    const current = currentOf(ctx);

    const actor = ctx.isDM
        ? findParticipant(ctx.participants, sensor?.casterId ?? '')
        : current;

    const onTurn = !!actor && current?.basicInfo.id === actor.basicInfo.id;

    const correction = isCorrection(ctx, onTurn, data.free);

    if (!controls(ctx, actor))
        throw new BattleAccessError(403, API_ERRORS.FORBIDDEN);

    if (actor && !correction) assertCanAct(ctx, actor.basicInfo.id);

    const by = sensor?.move?.by;

    const cost = by && costOfControl(by);

    const blocked =
        actor &&
        !correction &&
        cost &&
        fallsInMain(cost, ctx.meta.rules, by === 'action')
            ? restrictedActionBlock(actor, 'spell', ctx.meta.rules, cost)
            : null;

    if (blocked) throw ruleErrorOf('action_rejected', blocked);

    const out = moveSensor({
        map,
        participants: ctx.participants,
        sensorId: data.sensorId,
        actorId: actor?.basicInfo.id ?? '',
        correction,
        onTurn,
        to: data.to,
        rules: ctx.meta.rules,
    });

    if (!out.ok) {
        if (out.error === API_ERRORS.FORBIDDEN)
            throw new BattleAccessError(403, out.error);

        throw new BattleRuleError(
            out.params || out.error === API_ERRORS.ZONE_MOVE_NO_ACTION
                ? 'action_used'
                : 'action_rejected',
            out.error,
            out.params
        );
    }

    return {
        participants: out.participants,
        pending: ctx.pending,
        events: [systemEvent(ctx.scene.round, lineText(out.messages, '; '))],
        scene: { map: out.map },
    };
}
