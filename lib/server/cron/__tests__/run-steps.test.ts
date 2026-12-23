import { beforeEach, describe, expect, it, vi } from 'vitest';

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

beforeEach(() => vi.clearAllMocks());

describe('runCronSteps', () => {
    it('reports the result of every step', async () => {
        const report = await runCronSteps([
            { name: 'a', run: async () => ({ deleted: 2 }) },
            { name: 'b', run: async () => undefined },
        ]);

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
        ]);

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
        ]);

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
            { budgetMs: 1_000, clock: () => clock }
        );

        expect(late).not.toHaveBeenCalled();
        expect(report.ok).toBe(false);
        expect(report.steps.late).toEqual({ status: 'skipped' });
        expect(m.incr).toHaveBeenCalledWith('cron.step_failed', 1, {
            step: 'late',
        });
    });
});
