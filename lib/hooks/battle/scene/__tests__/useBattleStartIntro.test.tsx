// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { BattleStatus } from '@/lib/constants/battle';

const state = vi.hoisted(() => ({
    status: 'prepared',
    round: 1,
    log: [] as unknown[],
    fx: { userEnabled: true, motionAllowed: true },
}));

vi.mock('@/lib/hooks/battle/scene/useBattleScene', () => ({
    ...((fn) => ({
        useBattleScene: fn,
        useBattleSceneData: fn,
        useBattleSceneActions: fn,
        useBattleSceneStatus: fn,
        useBattleSceneIntents: fn,
    }))(() => ({
        battle: {
            id: 'b1',
            name: 'Ambush',
            status: state.status,
            currentRound: state.round,
            battleLog: state.log,
        },
        roster: { allies: [1, 2], enemies: [1, 2, 3] },
    })),
}));

vi.mock('@/lib/hooks/battle/fx/useFxEnabled', () => ({
    useFxEnabled: () => state.fx,
}));

import { useBattleStartIntro } from '@/lib/hooks/battle/scene/useBattleStartIntro';

beforeEach(() => {
    window.sessionStorage.clear();
    Object.assign(state, {
        status: BattleStatus.PREPARED,
        round: 1,
        log: [],
        fx: { userEnabled: true, motionAllowed: true },
    });
});

describe('useBattleStartIntro', () => {
    it('plays on PREPARED -> ACTIVE, exposes the summary, finish stops it', () => {
        const { result, rerender } = renderHook(() => useBattleStartIntro());

        expect(result.current.playing).toBe(false);

        state.status = BattleStatus.ACTIVE;
        rerender();

        expect(result.current.playing).toBe(true);
        expect(result.current.summary).toEqual({
            title: 'Ambush',
            allies: 2,
            enemies: 3,
        });
        expect(window.sessionStorage.getItem('intro:b1')).not.toBeNull();

        act(() => result.current.finish());

        expect(result.current.playing).toBe(false);
    });

    it('first load of an ACTIVE round-1 battle without actions plays; reload does not replay', () => {
        state.status = BattleStatus.ACTIVE;

        const first = renderHook(() => useBattleStartIntro());

        expect(first.result.current.playing).toBe(true);

        first.unmount();

        const reload = renderHook(() => useBattleStartIntro());

        expect(reload.result.current.playing).toBe(false);
    });

    it('a late joiner with log entries sees no intro', () => {
        state.status = BattleStatus.ACTIVE;
        state.log = [{ id: 'a' }];

        const { result } = renderHook(() => useBattleStartIntro());

        expect(result.current.playing).toBe(false);
    });

    it('no intro when FX are disabled or motion is reduced', () => {
        state.status = BattleStatus.ACTIVE;
        state.fx = { userEnabled: true, motionAllowed: false };

        const { result } = renderHook(() => useBattleStartIntro());

        expect(result.current.playing).toBe(false);
    });
});
