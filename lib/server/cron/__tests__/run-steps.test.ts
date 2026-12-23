import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
    incr: vi.fn(),
    flushMetrics: vi.fn(),
    error: vi.fn(),
}));

vi.mock('@/lib/ops/metrics', () => ({
    incr: m.incr,
    flushMetrics: m.flushMetrics,
}));
vi.mock('@/lib/utils/common/logger', () => ({ logger: { error: m.error } }));

import { runCronSteps } from '../run-steps';

const LIMITS = { budgetMs: 1_000, stepTimeoutMs: 100 };

const hang = () => new Promise<never>(() => {});

beforeEach(() => vi.clearAllMocks());

afterEach(() => {
    vi.useRealTimers();
    m.flushMetrics.mockReset();
});

describe('runCronSteps', () => {
    it('reports the result of every step', async () => {
        const report = await runCronSteps([
            { name: 'a', run: async () => ({ deleted: 2 }) },
            { name: 'b', run: async () => undefined },
        ], LIMITS);

        expect(report).toEqual({
            ok: true,
            steps: {
                a: { status: 'ok', result: { deleted: 2 } },
                b: { status: 'ok' },
            },
        });
        expect(m.incr).not.toHaveBeenCalled();
    });

    it('runs the rest after a failure, counts it and flushes the metric', async () => {
        const last = vi.fn(async () => ({ deleted: 1 }));

        const report = await runCronSteps([
            { name: 'broken', run: () => Promise.reject(new Error('db down')) },
            {
                name: 'sync-throw',
                run: () => {
                    throw new Error('boom');
                },
            },
            { name: 'last', run: last },
        ], LIMITS);

        expect(report.ok).toBe(false);
        expect(report.steps.broken).toEqual({ status: 'failed' });
        expect(report.steps['sync-throw']).toEqual({ status: 'failed' });
        expect(report.steps.last.status).toBe('ok');
        expect(JSON.stringify(report)).not.toContain('db down');
        expect(m.incr).toHaveBeenCalledWith('cron.step_failed', 1, {
            step: 'broken',
        });
        expect(m.error).toHaveBeenCalledTimes(2);
        expect(m.flushMetrics).toHaveBeenCalledOnce();
    });

    it('a step that finished but skipped some items counts as failed and keeps its result', async () => {
        const report = await runCronSteps([
            { name: 'sweep', run: async () => ({ deleted: 3, failed: 1 }) },
        ], LIMITS);

        expect(report).toEqual({
            ok: false,
            steps: {
                sweep: {
                    status: 'failed',
                    result: { deleted: 3, failed: 1 },
                },
            },
        });
        expect(m.incr).toHaveBeenCalledOnce();
    });

    it('starts no step past the time budget, so the run still reports itself', async () => {
        let clock = 0;

        const late = vi.fn();

        const report = await runCronSteps(
            [
                {
                    name: 'slow',
                    run: async () => {
                        clock = 1_000;
                    },
                },
                { name: 'late', run: late },
            ],
            { ...LIMITS, clock: () => clock }
        );

        expect(late).not.toHaveBeenCalled();
        expect(report.ok).toBe(false);
        expect(report.steps.late).toEqual({ status: 'skipped' });
        expect(m.incr).toHaveBeenCalledWith('cron.step_failed', 1, {
            step: 'late',
        });
    });

    it('gives up on a step past its timeout, tells it to stop and runs the next', async () => {
        vi.useFakeTimers();

        let given: AbortSignal | undefined;

        const next = vi.fn(async () => ({ deleted: 1 }));

        const running = runCronSteps(
            [
                {
                    name: 'stuck',
                    run: (signal) => {
                        given = signal;

                        return hang();
                    },
                },
                { name: 'next', run: next },
            ],
            LIMITS
        );

        await vi.advanceTimersByTimeAsync(LIMITS.stepTimeoutMs - 1);
        expect(given?.aborted).toBe(false);
        expect(next).not.toHaveBeenCalled();

        await vi.advanceTimersByTimeAsync(1);

        const report = await running;

        expect(given?.aborted).toBe(true);
        expect(report).toEqual({
            ok: false,
            steps: {
                stuck: { status: 'failed' },
                next: { status: 'ok', result: { deleted: 1 } },
            },
        });
        expect(m.incr).toHaveBeenCalledExactlyOnceWith('cron.step_failed', 1, {
            step: 'stuck',
        });
        expect(m.flushMetrics).toHaveBeenCalledOnce();
    });

    it('answers even when the metrics cannot be written', async () => {
        vi.useFakeTimers();
        m.flushMetrics.mockImplementation(hang);

        const running = runCronSteps([{ name: 'a', run: async () => {} }], LIMITS);

        await vi.advanceTimersByTimeAsync(5_000);

        expect((await running).ok).toBe(true);
    });
});
