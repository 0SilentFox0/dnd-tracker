import 'server-only';
import { flushMetrics, incr } from '@/lib/ops/metrics';
import { logger } from '@/lib/utils/common/logger';

/** Counts of what a step did; `failed` counts the items it had to leave out. */
export type CronCounts = Record<string, number>;

export interface CronStep {
    /** Kebab-case: it is also the metric label. */
    name: string;
    run: () => Promise<CronCounts | void>;
}

export interface CronStepReport {
    status: 'ok' | 'failed' | 'skipped';
    result?: CronCounts;
}

export interface CronReport {
    ok: boolean;
    steps: Record<string, CronStepReport>;
}

async function runStep({ name, run }: CronStep): Promise<CronStepReport> {
    try {
        const result = await run();

        if (!result) return { status: 'ok' };

        if (result.failed)
            logger.error(`[cron] ${name} finished with failures`, result);

        return { status: result.failed ? 'failed' : 'ok', result };
    } catch (error) {
        logger.error(`[cron] ${name} failed`, {}, error);

        return { status: 'failed' };
    }
}

/** Runs the steps one by one; a failed step never stops the next. Past the budget the rest is skipped: a killed function would report nothing. */
export async function runCronSteps(
    steps: CronStep[],
    { budgetMs = Infinity, clock = Date.now } = {}
): Promise<CronReport> {
    const startedAt = clock();

    const report: CronReport = { ok: true, steps: {} };

    for (const step of steps) {
        const outcome: CronStepReport =
            clock() - startedAt >= budgetMs
                ? { status: 'skipped' }
                : await runStep(step);

        report.steps[step.name] = outcome;

        if (outcome.status === 'ok') continue;

        report.ok = false;
        incr('cron.step_failed', 1, { step: step.name });
    }

    await flushMetrics();

    return report;
}
