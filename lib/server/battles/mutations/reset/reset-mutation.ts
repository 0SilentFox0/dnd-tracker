import { BattleStatus } from '@/lib/constants/battle';
import { pruneExpiredMapEffects } from '@/lib/utils/battle/fog/sensors';
import { modeReset } from '@/lib/utils/battle/modes/server';
import { withDrawnStartZones } from '@/lib/utils/battle/participant/presence/reserve';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { unbindPlanRefs } from '@/lib/utils/battle/plan/bind';
import { isEmptyMapState } from '@/lib/utils/battle/store/snapshot-state';

export function resetMutation(ctx: BattleMutationContext): MutationResult {
    const pruned = ctx.meta.map
        ? pruneExpiredMapEffects(ctx.meta.map, Number.POSITIVE_INFINITY)
        : null;

    const cleared = pruned ? modeReset(pruned) : ctx.meta.map;

    const restored = cleared && withDrawnStartZones(cleared);

    const map = restored === ctx.meta.map ? null : restored;

    return {
        participants: [],
        pending: [],
        scene: {
            status: BattleStatus.PREPARED,
            round: 1,
            turnIndex: 0,
            pendingChoice: null,
            sceneState: null,
            startedAt: null,
            completedAt: null,
            ...(ctx.meta.plan && {
                plan: unbindPlanRefs(ctx.meta.plan, [
                    ...ctx.participants,
                    ...ctx.pending,
                ]),
            }),
            ...(map && { map }),
            ...(!isEmptyMapState(ctx.meta.mapState) && { mapState: null }),
        },
        events: [],
        history: { clear: true },
    };
}
