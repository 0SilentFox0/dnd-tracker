import { buildStartOrder } from './start-battle-handler';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { BattleStatus } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/text-ref';
import { modeStart } from '@/lib/utils/battle/modes/server';
import { withoutStartZones } from '@/lib/utils/battle/participant/reserve';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { bindPlanRefs } from '@/lib/utils/battle/plan/bind';
import {
    battleActionToEvent,
    BattleRuleError,
    dmEvent,
} from '@/lib/utils/battle/store';

export function createStartMutation(build = buildStartOrder) {
    return async (ctx: BattleMutationContext): Promise<MutationResult> => {
        if (ctx.meta.setup.length === 0) {
            throw new BattleRuleError(
                'invalid_target',
                API_ERRORS.BATTLE_NO_PARTICIPANTS
            );
        }

        const heroesReadAt = new Date();

        const { order, reserve, triggerLogEntries } = await build(
            ctx.scene.id,
            ctx.scene.campaignId,
            ctx.meta.setup,
            ctx.meta.map,
            ctx.meta.rules
        );

        if (order.length === 0) {
            throw new BattleRuleError(
                'invalid_target',
                API_ERRORS.BATTLE_ONE_ON_FIELD
            );
        }

        const map = ctx.meta.map;

        const started = modeStart(map, order);

        const participants = started?.participants ?? order;

        const turnIndex = started?.turnIndex ?? 0;

        const bound = ctx.meta.plan
            ? bindPlanRefs(ctx.meta.plan, [...participants, ...reserve])
            : null;

        const unboundEvents = (bound?.unbound ?? []).map((id) =>
            dmEvent(
                1,
                textRef('battleLog.dm.planUnbound', {
                    label:
                        bound?.plan.triggers.find((t) => t.id === id)?.label ??
                        id,
                }),
                undefined,
                undefined,
                undefined,
                { dmOnly: true }
            )
        );

        return {
            heroesReadAt,
            participants,
            pending: reserve,
            scene: {
                status: BattleStatus.ACTIVE,
                startedAt: new Date(),
                completedAt: null,
                round: 1,
                turnIndex,

                pendingChoice: null,
                sceneState: null,
                rules: ctx.meta.rules,
                ...(map?.startZones && { map: withoutStartZones(map) }),
                ...(bound && { plan: bound.plan }),
            },
            events: [
                ...triggerLogEntries.map(battleActionToEvent),
                ...unboundEvents,
            ],
            history: { clear: true },
        };
    };
}
