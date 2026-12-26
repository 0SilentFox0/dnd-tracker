import 'server-only';
import { flushMetrics, incr } from '@/lib/ops/metrics';
import { withTimeout } from '@/lib/utils/common/async/with-timeout';
import { logger } from '@/lib/utils/common/logger';

/** Counts of what a step did; `failed` counts the items it had to leave out. */
export type CronCounts = Record<string, number>;

export interface CronStep {
    /** Kebab-case: it is also the metric label. */
    name: string;
    /** The signal aborts when the run gives up on the step: a step that deletes by an earlier search checks it right before each deletion. */
    run: (signal: AbortSignal) => Promise<CronCounts | void>;
}

export interface CronStepReport {
    status: 'ok' | 'failed' | 'skipped';
    result?: CronCounts;
}

export interface CronReport {
    ok: boolean;
    steps: Record<string, CronStepReport>;
}

const FLUSH_TIMEOUT_MS = 5_000;

async function runStep(
    { name, run }: CronStep,
    timeoutMs: number
): Promise<CronStepReport> {
    const abort = new AbortController();

    try {
        const result = await withTimeout(run(abort.signal), timeoutMs);

        if (!result) return { status: 'ok' };

        if (result.failed)
            logger.error(`[cron] ${name} finished with failures`, result);

        return { status: result.failed ? 'failed' : 'ok', result };
    } catch (error) {
        abort.abort();
        logger.error(`[cron] ${name} failed`, {}, error);

        return { status: 'failed' };
    }
}

interface CronLimits {
    /** No step starts later than this. */
    budgetMs: number;
    /** A step running longer is reported as failed and told to stop. */
    stepTimeoutMs: number;
    clock?: () => number;
}

/** Runs the steps one by one; a failed step never stops the next. The function must outlive `budgetMs + stepTimeoutMs`: a killed one would report nothing. */
export async function runCronSteps(
    steps: CronStep[],
    { budgetMs, stepTimeoutMs, clock = Date.now }: CronLimits
): Promise<CronReport> {
    const startedAt = clock();

    const report: CronReport = { ok: true, steps: {} };

    for (const step of steps) {
        const outcome: CronStepReport =
            clock() - startedAt >= budgetMs
                ? { status: 'skipped' }
                : await runStep(step, stepTimeoutMs);

        report.steps[step.name] = outcome;

        if (outcome.status === 'ok') continue;

        report.ok = false;
        incr('cron.step_failed', 1, { step: step.name });
    }

    await withTimeout(flushMetrics(), FLUSH_TIMEOUT_MS).catch((error) =>
        logger.error('[cron] metrics flush failed', {}, error)
    );

    return report;
}
