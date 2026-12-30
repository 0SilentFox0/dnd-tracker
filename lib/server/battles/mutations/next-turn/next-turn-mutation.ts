import { currentOf } from '@/lib/utils/battle/common/control';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { battleActionToEvent } from '@/lib/utils/battle/store';
import { BattleRuleError } from '@/lib/utils/battle/store/errors';
import { REJECT } from '@/lib/utils/battle/store/reject';
import { advanceTurn, assertCanEndTurn } from '@/lib/utils/battle/turn';
import { planHolds } from '@/lib/utils/battle/turn/victory/victory';

export const TURN_TIMER_GRACE_MS = 2000;

function assertTimerExpired(ctx: BattleMutationContext): void {
    const seconds = ctx.meta.turnTimerSeconds;

    const startedAt = ctx.scene.turnStartedAt?.getTime();

    if (
        !seconds ||
        startedAt === undefined ||
        Date.now() - startedAt < seconds * 1000 - TURN_TIMER_GRACE_MS
    )
        throw new BattleRuleError('action_rejected', REJECT.turnTimerRunning);
}

export function nextTurnMutation(
    ctx: BattleMutationContext,
    data: { auto?: true } = {}
): MutationResult {
    if (data.auto) assertTimerExpired(ctx);

    const ended = currentOf(ctx);

    if (ended && !ctx.isDM && !data.auto)
        assertCanEndTurn(ctx, ended.basicInfo.id);

    const out = advanceTurn({
        participants: ctx.participants,
        pending: ctx.pending,
        scene: ctx.scene,
        rng: ctx.rng,
        map: ctx.meta.map,
        rules: ctx.meta.rules,
        hold: planHolds(ctx.meta.plan),
    });

    return {
        participants: out.participants,
        pending: out.pending,
        scene: out.scene,
        events: out.actions.map(battleActionToEvent),
    };
}
