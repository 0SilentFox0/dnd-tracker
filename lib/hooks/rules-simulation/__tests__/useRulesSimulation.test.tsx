// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useRulesSimulation } from '../useRulesSimulation';

import { simulateRules } from '@/lib/api/rules';
import { startSimulation } from '@/lib/workers/battle-sim-client';

vi.mock('@/lib/api/rules', () => ({ simulateRules: vi.fn() }));

vi.mock('@/lib/workers/battle-sim-client', () => ({
    startSimulation: vi.fn(),
}));

const runs: {
    seed: number;
    progress: (done: number, total: number) => void;
    finish: (report: object) => void;
    stop: ReturnType<typeof vi.fn>;
}[] = [];

const auto = { from: 'auto' as const };

beforeEach(() => {
    runs.length = 0;
    vi.mocked(simulateRules).mockReset();
    vi.mocked(simulateRules).mockResolvedValue({ draft: null } as never);
    vi.mocked(startSimulation).mockImplementation((_pack, seed, on) => {
        let finish!: (report: object) => void;

        const result = new Promise((resolve) => {
            finish = resolve;
        });

        const run = {
            seed,
            progress: on.progress,
            finish,
            stop: vi.fn(() => null as object | null),
        };

        runs.push(run);

        return { result: result as never, stop: run.stop as never };
    });
});

const start = async () => {
    const view = renderHook(() => useRulesSimulation('c1'));

    await act(async () => view.result.current.run({}, auto));

    return view;
};

describe('useRulesSimulation', () => {
    it('follows the progress to the report', async () => {
        const { result } = await start();

        act(() => runs[0].progress(10, 200));

        expect(result.current.state).toMatchObject({
            phase: 'running',
            done: 10,
            total: 200,
        });

        await act(async () => runs[0].finish({ stopped: null }));

        expect(result.current.state.phase).toBe('done');
    });

    it('shows what was played when the DM stops', async () => {
        const { result } = await start();

        const partial = { stopped: 'user' };

        runs[0].stop.mockReturnValue(partial);
        act(() => result.current.stop());

        expect(result.current.state).toMatchObject({
            phase: 'done',
            report: partial,
        });
    });

    it('returns to idle before the first battle, and drops what comes late', async () => {
        const { result } = await start();

        act(() => result.current.stop());
        await act(async () => runs[0].finish({ stopped: null }));

        expect(runs[0].stop).toHaveBeenCalled();
        expect(result.current.state).toMatchObject({ phase: 'idle' });
        expect(result.current.state.report).toBeUndefined();
    });

    it('kills the worker when unmounted in the middle of a run', async () => {
        const view = await start();

        view.unmount();

        expect(runs[0].stop).toHaveBeenCalled();
    });

    it('runs the same pack with a new seed, without a request', async () => {
        const { result } = await start();

        await act(async () => result.current.run({}, auto));

        expect(simulateRules).toHaveBeenCalledTimes(1);
        expect(runs[1].seed).not.toBe(runs[0].seed);

        await act(async () =>
            result.current.run({}, { from: 'battle', battleId: 'b1' })
        );

        expect(simulateRules).toHaveBeenCalledTimes(2);
    });

    it('keeps the words of the server when the request fails', async () => {
        vi.mocked(simulateRules).mockRejectedValueOnce(new Error('no heroes'));

        const { result } = await start();

        expect(result.current.state).toMatchObject({
            phase: 'failed',
            error: 'no heroes',
        });

        await act(async () => result.current.run({}, auto));

        expect(result.current.state.phase).toBe('running');
    });
});
