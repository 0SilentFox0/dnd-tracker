// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useBattle } from '../useBattles';

import type { BattleScene } from '@/types/api';

const { getBattle, getBattleVersion } = vi.hoisted(() => ({
    getBattle: vi.fn(),
    getBattleVersion: vi.fn(),
}));

vi.mock('@/lib/api/battles', async (orig) => ({
    ...(await orig<object>()),
    getBattle,
    getBattleVersion,
}));

const battle = (version: number, turn: number) =>
    ({
        id: 'b1',
        status: 'active',
        initiativeOrder: [],
        battleLog: [],
        participants: [],
        currentRound: 1,
        currentTurnIndex: turn,
        version,
        isDM: true,
    }) as unknown as BattleScene;

describe('useBattle', () => {
    it('відповідь GET зі старішою версією не перезаписує новішу дельту в кеші', async () => {
        const qc = new QueryClient({
            defaultOptions: { queries: { retry: false } },
        });

        const wrapper = ({ children }: { children: ReactNode }) => (
            <QueryClientProvider client={qc}>{children}</QueryClientProvider>
        );

        getBattle.mockResolvedValueOnce(battle(5, 0));

        const { result } = renderHook(() => useBattle('c1', 'b1'), { wrapper });

        await waitFor(() => expect(result.current.data?.version).toBe(5));

        act(() => qc.setQueryData(['battle', 'c1', 'b1'], battle(7, 2)));

        getBattle.mockResolvedValueOnce({ ...battle(6, 1), isDM: undefined });

        await act(async () => {
            await qc.invalidateQueries({ queryKey: ['battle', 'c1', 'b1'] });
        });

        expect(
            qc.getQueryData<BattleScene>(['battle', 'c1', 'b1'])
        ).toMatchObject({ version: 7, currentTurnIndex: 2 });
    });
});

describe('useBattle: polling without Pusher (S4-6)', () => {
    const POLL_MS = 30_000;

    const key = ['battle', 'c1', 'b1'];

    function mount(initial = battle(5, 0)) {
        const qc = new QueryClient({
            defaultOptions: { queries: { retry: false } },
        });

        qc.setQueryData(key, initial);

        const wrapper = ({ children }: { children: ReactNode }) => (
            <QueryClientProvider client={qc}>{children}</QueryClientProvider>
        );

        const renders = vi.fn();

        const view = renderHook(
            () => {
                const { data } = useBattle('c1', 'b1');

                renders(data?.version);

                return data;
            },
            { wrapper }
        );

        return { qc, renders, view };
    }

    const poll = (times = 1) =>
        act(async () => {
            await vi.advanceTimersByTimeAsync(times * POLL_MS);
            await vi.advanceTimersByTimeAsync(1);
        });

    const invalidate = (qc: QueryClient) =>
        act(async () => {
            await qc.invalidateQueries({ queryKey: key });
            await vi.advanceTimersByTimeAsync(1);
        });

    beforeEach(() => {
        vi.useFakeTimers();
        getBattle.mockReset();
        getBattleVersion.mockReset();
    });

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
    });

    it('the same version: only the version is asked, the scene object and the render stay', async () => {
        const { renders, view } = mount();

        const before = view.result.current;

        renders.mockClear();
        getBattleVersion.mockResolvedValue({ version: 5 });
        await poll(2);

        expect(getBattleVersion).toHaveBeenCalledTimes(2);
        expect(getBattleVersion).toHaveBeenCalledWith('c1', 'b1');
        expect(getBattle).not.toHaveBeenCalled();
        expect(view.result.current).toBe(before);
        expect(renders).not.toHaveBeenCalled();
    });

    it('a newer version: one full GET', async () => {
        const { view } = mount();

        getBattleVersion.mockResolvedValue({ version: 6 });
        getBattle.mockResolvedValue(battle(6, 1));
        await poll();

        expect(getBattleVersion).toHaveBeenCalledTimes(1);
        expect(getBattle).toHaveBeenCalledTimes(1);
        expect(view.result.current).toMatchObject({
            version: 6,
            currentTurnIndex: 1,
        });
    });

    it('a delta written while the version is asked counts as cached', async () => {
        const { qc, view } = mount();

        getBattleVersion.mockImplementation(async () => {
            qc.setQueryData(key, battle(6, 1));

            return { version: 6 };
        });
        await poll();

        expect(getBattle).not.toHaveBeenCalled();
        expect(view.result.current?.version).toBe(6);
    });

    it('an invalidated scene is read at once, without asking the version', async () => {
        const { qc, view } = mount();

        getBattle.mockResolvedValue(battle(6, 1));
        await invalidate(qc);

        expect(getBattleVersion).not.toHaveBeenCalled();
        expect(getBattle).toHaveBeenCalledTimes(1);
        expect(view.result.current?.version).toBe(6);
    });

    it('a failed version request backs the polling off and keeps the scene', async () => {
        const { view } = mount();

        getBattleVersion.mockRejectedValue(new Error('503'));
        await poll();
        await poll();

        expect(getBattleVersion).toHaveBeenCalledTimes(1);
        expect(getBattle).not.toHaveBeenCalled();
        expect(view.result.current?.version).toBe(5);
    });

    it('a delta that lands during a full GET is not rolled back by its older answer', async () => {
        const { qc, view } = mount();

        getBattle.mockImplementation(async () => {
            qc.setQueryData(key, battle(7, 2));

            return battle(6, 1);
        });
        await invalidate(qc);

        expect(view.result.current).toMatchObject({
            version: 7,
            currentTurnIndex: 2,
        });
    });
});

describe('useBattle — опитування без Pusher', () => {
    const intervalFor = async (
        status: BattleScene['status'],
        options?: Parameters<typeof useBattle>[2]
    ) => {
        const qc = new QueryClient({
            defaultOptions: { queries: { retry: false } },
        });

        const wrapper = ({ children }: { children: ReactNode }) => (
            <QueryClientProvider client={qc}>{children}</QueryClientProvider>
        );

        getBattle.mockResolvedValueOnce({ ...battle(1, 0), status });

        const { result } = renderHook(() => useBattle('c1', 'b1', options), {
            wrapper,
        });

        await waitFor(() => expect(result.current.data?.status).toBe(status));

        const query = qc
            .getQueryCache()
            .find({ queryKey: ['battle', 'c1', 'b1'] });

        const interval = query?.observers[0]?.options.refetchInterval;

        return typeof interval === 'function'
            ? interval(query as never)
            : interval;
    };

    it.each(['prepared', 'active'] as const)(
        'бій %s опитується раз на 30 с',
        async (status) => {
            expect(await intervalFor(status)).toBe(30_000);
        }
    );

    it('завершений бій не опитується', async () => {
        expect(await intervalFor('completed')).toBe(false);
    });

    it('з Pusher не опитується навіть у prepared', async () => {
        expect(await intervalFor('prepared', { pausePolling: true })).toBe(
            false
        );
    });
});
