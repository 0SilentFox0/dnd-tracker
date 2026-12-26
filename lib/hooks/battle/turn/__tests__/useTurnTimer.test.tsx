// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/api/client';
import { BattleStatus } from '@/lib/constants/battle';
import { useTurnTimer } from '@/lib/hooks/battle/turn/useTurnTimer';

const mutate = vi.fn();

const STARTED = new Date(Date.now() - 120_000).toISOString();

let seq = 0;

let scene: ReturnType<typeof makeScene>;

const makeScene = (
    over: Record<string, unknown> = {},
    battleId = `b${seq}`
) => ({
    campaignId: 'c',
    battleId,
    battle: {
        version: 1,
        status: BattleStatus.ACTIVE,
        turnTimerSeconds: 60,
        turnStartedAt: STARTED,
        currentTurnIndex: 0,
        pendingChoice: null,
        ...over,
    },
    viewer: { isDM: true, userId: 'u' },
    turn: { current: { basicInfo: { controlledBy: 'dm' } } },
    anyPending: false,
});

vi.mock('@/lib/hooks/battle/scene/context/useBattleScene', () => ({
    ...((fn) => ({
        useBattleSceneData: fn,
        useBattleSceneActions: fn,
        useBattleSceneStatus: fn,
        useBattleSceneIntents: fn,
    }))(() => scene),
}));

vi.mock('@/lib/hooks/battles', () => ({ useNextTurn: () => ({ mutate }) }));

describe('useTurnTimer', () => {
    beforeEach(() => {
        mutate.mockReset();
        seq += 1;
        scene = makeScene();
    });

    it('sends next-turn once for an expired turn despite version bumps and remounts', () => {
        const first = renderHook(() => useTurnTimer());

        scene = makeScene({ version: 2 });
        first.rerender();
        first.unmount();

        renderHook(() => useTurnTimer());

        expect(mutate).toHaveBeenCalledTimes(1);
    });

    it('does not end the turn while a check waits for a roll', () => {
        scene = makeScene({
            initiativeOrder: [
                {
                    basicInfo: { id: 'p', controlledBy: 'u' },
                    combatStats: { status: 'active', currentHp: 5 },
                    battleData: { pendingChecks: [{ id: 'k' }] },
                },
            ],
        });

        const hook = renderHook(() => useTurnTimer());

        expect(mutate).not.toHaveBeenCalled();
        expect(hook.result.current.secondsLeft).toBe(0);
    });

    it('sends again for the next expired turn', () => {
        const hook = renderHook(() => useTurnTimer());

        scene = makeScene({
            currentTurnIndex: 1,
            turnStartedAt: new Date(Date.now() - 90_000).toISOString(),
        });
        hook.rerender();

        expect(mutate).toHaveBeenCalledTimes(2);
    });

    it('tries again after a failure that is not a conflict, a few times', () => {
        vi.useFakeTimers();
        mutate.mockImplementation((_, opts) => opts.onError(new Error('net')));

        const hook = renderHook(() => useTurnTimer());

        expect(mutate).toHaveBeenCalledTimes(1);

        act(() => vi.advanceTimersByTime(5_000));
        expect(mutate).toHaveBeenCalledTimes(2);

        for (let i = 0; i < 20; i++) act(() => vi.advanceTimersByTime(60_000));

        expect(mutate).toHaveBeenCalledTimes(6);

        hook.unmount();
        vi.useRealTimers();
    });

    it('does not repeat a turn the server has already passed', () => {
        vi.useFakeTimers();
        mutate.mockImplementation((_, opts) =>
            opts.onError(new ApiError('conflict', 409, '/turn'))
        );

        renderHook(() => useTurnTimer());
        act(() => vi.advanceTimersByTime(60_000));

        expect(mutate).toHaveBeenCalledTimes(1);
        vi.useRealTimers();
    });
});
