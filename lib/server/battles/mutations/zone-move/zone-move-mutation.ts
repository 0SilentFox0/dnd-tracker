import type { z } from 'zod';

import { API_ERRORS } from '@/lib/constants/api-errors';
import type { zoneMoveSchema } from '@/lib/schemas/battle/battles';
import { findParticipant } from '@/lib/utils/abilities/engine/core/participants';
import {
    controls,
    currentOf,
    isCorrection,
} from '@/lib/utils/battle/common/control';
import { costOfControl } from '@/lib/utils/battle/economy/costs';
import { lineText } from '@/lib/utils/battle/log/lines';
import {
    fallsInMain,
    restrictedActionBlock,
} from '@/lib/utils/battle/participant/restricted-actions';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { moveZone } from '@/lib/utils/battle/spell/zones/move';
import {
    BattleAccessError,
    BattleRuleError,
    systemEvent,
} from '@/lib/utils/battle/store';
import { ruleErrorOf } from '@/lib/utils/battle/store/errors';
import { assertCanAct } from '@/lib/utils/battle/turn';
import { rngOf } from '@/lib/utils/common/rng';

export type ZoneMoveBody = z.infer<typeof zoneMoveSchema>;

export function zoneMoveMutation(
    ctx: BattleMutationContext,
    data: ZoneMoveBody
): MutationResult {
    const map = ctx.meta.map;

    if (!map)
        throw new BattleRuleError('action_rejected', API_ERRORS.BATTLE_NO_MAP);

    const zone = map.spellZones?.[data.zoneId];

    const current = currentOf(ctx);

    const actor = ctx.isDM
        ? findParticipant(ctx.participants, zone?.casterId ?? '')
        : current;

    const onTurn = !!actor && current?.basicInfo.id === actor.basicInfo.id;

    const correction = isCorrection(ctx, onTurn, data.free);

    if (!controls(ctx, actor))
        throw new BattleAccessError(403, API_ERRORS.FORBIDDEN);

    if (actor && !correction) assertCanAct(ctx, actor.basicInfo.id);

    const by = zone?.move?.by;

    const cost =
        by === 'action' || by === 'bonusAction' ? costOfControl(by) : null;

    const blocked =
        actor &&
        !correction &&
        cost &&
        fallsInMain(cost, ctx.meta.rules, by === 'action')
            ? restrictedActionBlock(actor, 'spell', ctx.meta.rules, cost)
            : null;

    if (blocked) throw ruleErrorOf('action_rejected', blocked);

    const out = moveZone({
        map,
        participants: ctx.participants,
        zoneId: data.zoneId,
        actorId: actor?.basicInfo.id ?? '',
        correction,
        onTurn,
        to: data.to,
        round: ctx.scene.round,
        rng: rngOf(ctx),
        rules: ctx.meta.rules,
    });

    if (!out.ok) {
        if (out.error === API_ERRORS.FORBIDDEN)
            throw new BattleAccessError(403, out.error);

        const code =
            out.params || out.error === API_ERRORS.ZONE_MOVE_NO_ACTION
                ? 'action_used'
                : 'action_rejected';

        throw new BattleRuleError(code, out.error, out.params);
    }

    return {
        participants: out.participants,
        pending: ctx.pending,
        events: [systemEvent(ctx.scene.round, lineText(out.messages, '; '))],
        scene: { map: out.map },
    };
}
