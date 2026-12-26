import { buildStartOrder } from './start-battle-handler';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { BattleStatus } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { takesTurn } from '@/lib/utils/abilities/engine/core/participants';
import { modeStart } from '@/lib/utils/battle/modes/server';
import { withoutStartZones } from '@/lib/utils/battle/participant/presence/reserve';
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
import {
    advanceTurn,
    type AdvanceTurnInput,
} from '@/lib/utils/battle/turn/advance-turn';
import { losesTurn } from '@/lib/utils/battle/turn/start/mechanic-turn';
import { planHolds } from '@/lib/utils/battle/turn/victory/victory';

/** A mechanic that downs or halts the first to act in the same call passes the turn on */
function passLostFirstTurn(input: AdvanceTurnInput) {
    const first = input.participants[input.scene.turnIndex];

    if (
        first?.battleData.mechanicsTurnRound !== 1 ||
        first.battleData.pendingChecks?.length ||
        (takesTurn(first, 1) && !losesTurn(first))
    )
        return null;

    return advanceTurn(input);
}

export function createStartMutation(build = buildStartOrder) {
    return async (ctx: BattleMutationContext): Promise<MutationResult> => {
        if (ctx.meta.setup.length === 0) {
            throw new BattleRuleError(
                'invalid_target',
                API_ERRORS.BATTLE_NO_PARTICIPANTS
            );
        }

        const { order, reserve, triggerLogEntries, heroesRead } = await build(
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

        const opening = {
            ...ctx.scene,
            status: BattleStatus.ACTIVE,
            round: 1,
            turnIndex,
        };

        const passed = passLostFirstTurn({
            participants,
            pending: reserve,
            scene: opening,
            map,
            rules: ctx.meta.rules,
            hold: planHolds(ctx.meta.plan),
        });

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
            heroesRead,
            participants: passed?.participants ?? participants,
            pending: passed?.pending ?? reserve,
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
                ...passed?.scene,
            },
            events: [
                ...triggerLogEntries.map(battleActionToEvent),
                ...unboundEvents,
                ...(passed?.actions.map(battleActionToEvent) ?? []),
            ],
            history: { clear: true },
        };
    };
}
