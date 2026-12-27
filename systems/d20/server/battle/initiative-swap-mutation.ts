import { z } from 'zod';

import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    BattleAccessError,
    type BattleMutationContext,
    BattleRuleError,
    controls,
    dmEvent,
    enterChangedTurn,
    findParticipant,
    handedOverState,
    type MutationResult,
    textRef,
} from '@/lib/utils/battle/kit';
import { D20_ERRORS } from '@/systems/d20/constants/errors';
import {
    swapInitiative,
    type SwapInput,
    type SwapRefusal,
    swapRefusal,
} from '@/systems/d20/rules/initiative/swap';
import {
    type SwapRequest,
    swapRequestsOf,
    withSwapRequests,
} from '@/systems/d20/rules/initiative/swap-state';

export const initiativeSwapSchema = z.object({
    actorId: z.string().min(1),
    allyId: z.string().min(1),
});

export const initiativeSwapRespondSchema = initiativeSwapSchema.extend({
    accept: z.boolean(),
});

export type InitiativeSwapBody = z.infer<typeof initiativeSwapSchema>;

export type InitiativeSwapRespondBody = z.infer<
    typeof initiativeSwapRespondSchema
>;

const REFUSALS: Record<SwapRefusal, string> = {
    notAllowed: D20_ERRORS.INITIATIVE_SWAP_NOT_ALLOWED,
    notAlly: D20_ERRORS.INITIATIVE_SWAP_NOT_ALLY,
    round: D20_ERRORS.INITIATIVE_SWAP_ROUND,
    acted: D20_ERRORS.INITIATIVE_SWAP_ACTED,
    incapacitated: D20_ERRORS.INITIATIVE_SWAP_INCAPACITATED,
    used: D20_ERRORS.INITIATIVE_SWAP_USED,
};

const inputOf = (ctx: BattleMutationContext, body: InitiativeSwapBody): SwapInput => ({
    participants: ctx.participants,
    actorId: body.actorId,
    allyId: body.allyId,
    round: ctx.scene.round,
    turnIndex: ctx.scene.turnIndex,
    rules: ctx.meta.rules,
});

const same = (a: SwapRequest, b: SwapRequest) =>
    a.actorId === b.actorId && a.allyId === b.allyId;

/** Requests that no longer satisfy the swap rules lapse whenever the list is rewritten */
const stillValid = (ctx: BattleMutationContext) => (r: SwapRequest) =>
    swapRefusal(inputOf(ctx, r)) === null;

const scenePatch = (
    ctx: BattleMutationContext,
    requests: SwapRequest[],
    slot = ctx.scene.sceneState
) => ({
    sceneState: withSwapRequests(slot, requests) ?? null,
});

export function initiativeSwapRequestMutation(
    ctx: BattleMutationContext,
    body: InitiativeSwapBody
): MutationResult {
    const actor = findParticipant(ctx.participants, body.actorId);

    if (!actor)
        throw new BattleAccessError(
            404,
            API_ERRORS.BATTLE_PARTICIPANT_NOT_IN_BATTLE
        );

    if (!controls(ctx, actor))
        throw new BattleAccessError(403, API_ERRORS.FORBIDDEN);

    const reason = swapRefusal(inputOf(ctx, body));

    if (reason) throw new BattleRuleError('action_rejected', REFUSALS[reason]);

    const kept = swapRequestsOf(ctx.scene.sceneState).filter(
        (r) => r.actorId !== body.actorId && stillValid(ctx)(r)
    );

    return {
        participants: ctx.participants,
        pending: ctx.pending,
        events: [],
        scene: scenePatch(ctx, [
            ...kept,
            { actorId: body.actorId, allyId: body.allyId },
        ]),
    };
}

export function initiativeSwapRespondMutation(
    ctx: BattleMutationContext,
    body: InitiativeSwapRespondBody
): MutationResult {
    const ally = findParticipant(ctx.participants, body.allyId);

    if (!ally)
        throw new BattleAccessError(
            404,
            API_ERRORS.BATTLE_PARTICIPANT_NOT_IN_BATTLE
        );

    if (!controls(ctx, ally))
        throw new BattleAccessError(403, API_ERRORS.FORBIDDEN);

    const requests = swapRequestsOf(ctx.scene.sceneState);

    if (!requests.some((r) => same(r, body)))
        throw new BattleRuleError(
            'action_rejected',
            D20_ERRORS.INITIATIVE_SWAP_NO_REQUEST
        );

    const rest = requests.filter((r) => !same(r, body) && stillValid(ctx)(r));

    const lapsed = () => ({
        participants: ctx.participants,
        pending: ctx.pending,
        events: [],
        scene: scenePatch(ctx, rest),
    });

    if (!body.accept) return lapsed();

    const swapped = swapInitiative(inputOf(ctx, body));

    if (!swapped.ok) return lapsed();

    const { turnIndex } = ctx.scene;

    const entered = enterChangedTurn({
        before: ctx.participants,
        after: swapped.participants,
        fromIndex: turnIndex,
        toIndex: turnIndex,
        round: ctx.scene.round,
        rng: ctx.rng,
        map: ctx.meta.map,
        rules: ctx.meta.rules,
    });

    const actor = findParticipant(ctx.participants, body.actorId);

    return {
        participants: entered.participants,
        pending: ctx.pending,
        reordered: true,
        scene: {
            ...(entered.turnIndex !== turnIndex && {
                turnIndex: entered.turnIndex,
            }),
            ...scenePatch(
                ctx,
                rest.filter(
                    (r) =>
                        r.actorId !== body.actorId && r.allyId !== body.actorId
                ),
                handedOverState(
                    ctx.meta.rules,
                    ctx.scene.sceneState,
                    ctx.participants[turnIndex],
                    entered.participants[entered.turnIndex]
                )
            ),
        },
        events: [
            dmEvent(
                ctx.scene.round,
                textRef('battleLog.initiativeSwapped', {
                    actor: actor?.basicInfo.name ?? '',
                    ally: ally.basicInfo.name,
                })
            ),
            ...(entered.messages.length > 0
                ? [
                      dmEvent(ctx.scene.round, [
                          textRef('battleLog.triggers.turnStart'),
                          ...entered.messages,
                      ]),
                  ]
                : []),
        ],
    };
}
