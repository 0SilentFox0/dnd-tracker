import { z } from 'zod';

import { turnStartEvents } from './turn-start-events';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { LIST_LIMITS } from '@/lib/constants/list-limits';
import { textRef } from '@/lib/i18n/translate/text-ref';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import {
    handedOverState,
    sceneStatePatch,
} from '@/lib/utils/battle/scene-state';
import { BattleRuleError, dmEvent } from '@/lib/utils/battle/store';
import { enterChangedTurn, reorderParticipants } from '@/lib/utils/battle/turn';

export const initiativeReorderSchema = z.object({
    order: z.array(z.string().min(1)).min(1).max(LIST_LIMITS.targets),
});

export type InitiativeReorderBody = z.infer<typeof initiativeReorderSchema>;

export function initiativeReorderMutation(
    ctx: BattleMutationContext,
    body: InitiativeReorderBody
): MutationResult {
    const reordered = reorderParticipants(ctx.participants, body.order);

    if (!reordered)
        throw new BattleRuleError(
            'invalid_target',
            API_ERRORS.BATTLE_INITIATIVE_ORDER_INVALID
        );

    if (reordered.every((p, i) => p === ctx.participants[i]))
        return {
            participants: ctx.participants,
            pending: ctx.pending,
            events: [],
        };

    const { turnIndex } = ctx.scene;

    const entered = enterChangedTurn({
        before: ctx.participants,
        after: reordered,
        fromIndex: turnIndex,
        toIndex: turnIndex,
        round: ctx.scene.round,
        rng: ctx.rng,
        map: ctx.meta.map,
        rules: ctx.meta.rules,
    });

    const scene = {
        ...(entered.turnIndex !== turnIndex && {
            turnIndex: entered.turnIndex,
        }),
        ...sceneStatePatch(
            ctx.scene.sceneState,
            handedOverState(
                ctx.meta.rules,
                ctx.scene.sceneState,
                ctx.participants[turnIndex],
                entered.participants[entered.turnIndex]
            ) ?? null
        ),
    };

    return {
        participants: entered.participants,
        pending: ctx.pending,
        ...(Object.keys(scene).length > 0 && { scene }),
        reordered: true,
        events: [
            dmEvent(
                ctx.scene.round,
                textRef('battleLog.dm.initiativeReordered')
            ),
            ...turnStartEvents(ctx.scene.round, entered.messages),
        ],
    };
}
