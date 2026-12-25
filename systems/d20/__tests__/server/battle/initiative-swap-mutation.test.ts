import { describe, expect, it, vi } from 'vitest';

import { context } from '@/lib/server/battles/__tests__/mutations/fixtures';
import { runBattleMutation } from '@/lib/server/battles/run-mutation';
import {
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import type { BattleMutationContext } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { D20_ERRORS } from '@/systems/d20/constants/errors';
import { swapRequestsOf } from '@/systems/d20/rules/initiative/swap-state';
import {
    initiativeSwapRequestMutation,
    initiativeSwapRespondMutation,
} from '@/systems/d20/server/battle/initiative-swap-mutation';
import {
    pendingMoraleOf,
    withPendingMorale,
} from '@/systems/morale/rules/state';
import type { BattleParticipant } from '@/types/battle';

const alert = resolved({
    trigger: { event: 'passive' },
    effects: [{ kind: 'flag', flag: 'initiativeSwap' }],
} as never);

const member = (
    id: string,
    initiative: number,
    controlledBy: string,
    withAlert = false
): BattleParticipant => {
    const p = makeParticipant({ id, abilities: withAlert ? [alert] : [] });

    return {
        ...p,
        basicInfo: { ...p.basicInfo, controlledBy },
        abilities: { ...p.abilities, initiative },
    };
};

const ctxOf = (
    over: Partial<BattleMutationContext> & { round?: number } = {}
): BattleMutationContext => {
    const { round, ...rest } = over;

    const base = context({
        participants: [
            member('a', 20, 'u-a'),
            member('b', 15, 'u-b', true),
            member('c', 10, 'u-c'),
        ],
        userId: 'u-b',
        ...rest,
    });

    return {
        ...base,
        scene: {
            ...base.scene,
            round: round ?? 1,
        },
    };
};

const ask = { actorId: 'b', allyId: 'c' };

const withRequest = (over: Partial<BattleMutationContext> = {}) => {
    const out = initiativeSwapRequestMutation(ctxOf(), ask);

    const base = ctxOf(over);

    return {
        ...base,
        scene: {
            ...base.scene,
            sceneState: out.scene?.sceneState ?? undefined,
        },
    };
};

describe('initiative-swap request', () => {
    it('stores a request in the scene slot and leaves participants alone', () => {
        const base = ctxOf();

        const out = initiativeSwapRequestMutation(base, ask);

        expect(out.participants).toBe(base.participants);
        expect(out.events).toEqual([]);
        expect(swapRequestsOf(out.scene?.sceneState ?? undefined)).toEqual([ask]);
    });

    it("someone else's hero: 403", () => {
        expect(() =>
            initiativeSwapRequestMutation(ctxOf({ userId: 'u-c' }), ask)
        ).toThrow(expect.objectContaining({ status: 403 }));
    });

    it('rule refusal keeps the domain error', () => {
        expect(() =>
            initiativeSwapRequestMutation(ctxOf({ round: 2 }), ask)
        ).toThrow(
            expect.objectContaining({
                message: D20_ERRORS.INITIATIVE_SWAP_ROUND,
            })
        );
    });
});

describe('initiative-swap respond', () => {
    it('the ally controller accepts: order, current turn and log change; request is gone', () => {
        const ctx = withRequest({ userId: 'u-c' });

        const out = initiativeSwapRespondMutation(ctx, { ...ask, accept: true });

        expect(out.reordered).toBe(true);
        expect(out.participants.map((p) => p.basicInfo.id)).toEqual(['a', 'c', 'b']);
        expect(swapRequestsOf(out.scene?.sceneState ?? undefined)).toEqual([]);
        expect(out.events).toHaveLength(1);
        expect(out.scene?.turnIndex).toBeUndefined();
    });

    it('accepting costs the actor the use: a second swap is refused', () => {
        const accepted = initiativeSwapRespondMutation(
            withRequest({ userId: 'u-c' }),
            { ...ask, accept: true }
        );

        expect(() =>
            initiativeSwapRequestMutation(
                ctxOf({ participants: accepted.participants, userId: 'u-b' }),
                { actorId: 'b', allyId: 'a' }
            )
        ).toThrow(
            expect.objectContaining({ message: D20_ERRORS.INITIATIVE_SWAP_USED })
        );
    });

    it('declining removes the request and costs nothing', () => {
        const ctx = withRequest({ userId: 'u-c' });

        const out = initiativeSwapRespondMutation(ctx, { ...ask, accept: false });

        expect(out.participants).toBe(ctx.participants);
        expect(out.reordered).toBeUndefined();
        expect(swapRequestsOf(out.scene?.sceneState ?? undefined)).toEqual([]);
        expect(() =>
            initiativeSwapRequestMutation(ctxOf(), ask)
        ).not.toThrow();
    });

    it("another player cannot answer for the ally: 403; the DM can", () => {
        expect(() =>
            initiativeSwapRespondMutation(withRequest({ userId: 'u-a' }), {
                ...ask,
                accept: true,
            })
        ).toThrow(expect.objectContaining({ status: 403 }));

        const out = initiativeSwapRespondMutation(
            withRequest({ userId: 'dm', isDM: true }),
            { ...ask, accept: true }
        );

        expect(out.reordered).toBe(true);
    });

    it('a request that was never made is rejected', () => {
        expect(() =>
            initiativeSwapRespondMutation(ctxOf({ userId: 'u-c' }), {
                ...ask,
                accept: true,
            })
        ).toThrow(
            expect.objectContaining({
                message: D20_ERRORS.INITIATIVE_SWAP_NO_REQUEST,
            })
        );
    });

    it('a request lapses once conditions stop holding: accepting changes nothing and drops it', () => {
        const ctx = withRequest({ userId: 'u-c' });

        const late = { ...ctx, scene: { ...ctx.scene, round: 2 } };

        const out = initiativeSwapRespondMutation(late, { ...ask, accept: true });

        expect(out.participants).toBe(late.participants);
        expect(out.reordered).toBeUndefined();
        expect(swapRequestsOf(out.scene?.sceneState ?? undefined)).toEqual([]);
    });

    it('the turn moves to the ally when the actor was current and had not acted', () => {
        const ctx = withRequest({ userId: 'u-c' });

        const first = {
            ...ctx,
            scene: { ...ctx.scene, turnIndex: 1 },
        };

        const out = initiativeSwapRespondMutation(first, { ...ask, accept: true });

        expect(out.participants[1].basicInfo.id).toBe('c');
        expect(out.scene?.turnIndex ?? 1).toBe(1);
    });
});

it('the check of the turn the swap takes away goes with it', () => {
    const ctx = withRequest({ userId: 'u-c' });

    const checked = {
        ...ctx,
        scene: {
            ...ctx.scene,
            turnIndex: 1,
            sceneState: withPendingMorale(ctx.scene.sceneState, {
                participantId: 'b',
                d10Roll: 1,
                moraleResult: {
                    shouldSkipTurn: true,
                    hasExtraTurn: false,
                    moralePositive: false,
                    message: 'panic',
                },
            }),
        },
    };

    const out = initiativeSwapRespondMutation(checked, {
        ...ask,
        accept: true,
    });

    expect(pendingMoraleOf(out.scene?.sceneState ?? undefined)).toBeNull();
});

describe('initiative-swap through the pipeline', () => {
    it('an accepted swap reaches saveBattle as a reordered outcome with the new order', async () => {
        const ctx = withRequest({ userId: 'u-c' });

        const saveBattle = vi.fn(async () => ({
            battleId: 'b1',
            version: 3,
            scene: {
                status: 'active',
                round: 1,
                turnIndex: 0,
                pendingChoice: null,
            },
            upserted: [],
            fullIds: [],
            removed: [],
            events: [],
        }));

        await runBattleMutation(
            new Request('http://x/api', { method: 'POST', body: '{}' }),
            {
                params: { id: 'c1', battleId: 'b1' },
                access: 'member',
                mutate: (loadedCtx) =>
                    initiativeSwapRespondMutation(loadedCtx, {
                        ...ask,
                        accept: true,
                    }),
            },
            {
                getUserId: async () => 'u-c',
                rateLimit: async () => ({
                    allowed: true,
                    count: 1,
                    limit: 30,
                    retryAfterSeconds: 10,
                }),
                loadBattle: async () =>
                    ({
                        scene: ctx.scene,
                        meta: ctx.meta,
                        participants: ctx.participants,
                        pending: ctx.pending,
                        isDM: false,
                        isMember: true,
                    }) as never,
                saveBattle: saveBattle as never,
                publish: vi.fn(),
                loadRecentEvents: async () => [],
            }
        );

        const [, outcome] = saveBattle.mock.calls[0] as unknown as [
            unknown,
            {
                reordered?: boolean;
                participants: BattleParticipant[];
                scene?: { turnIndex?: number };
            },
        ];

        expect(outcome.reordered).toBe(true);
        expect(outcome.participants.map((p) => p.basicInfo.id)).toEqual([
            'a',
            'c',
            'b',
        ]);
        expect(outcome.scene?.turnIndex).toBeUndefined();
    });
});
