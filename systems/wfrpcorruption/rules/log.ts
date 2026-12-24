import { line, type LogDescriber, num } from '@/systems/wfrp/rules/public';
import type { LogLine } from '@/types/text';

export const describeCorruptionLog: LogDescriber = (kind, d) => {
    if (kind !== 'corruption') return null;

    if (d.undo) return line('corruptionUndo');

    const { test, mutation } = (d.summary ?? {}) as {
        test?: {
            roll?: unknown;
            target?: unknown;
            sl?: unknown;
            outcome?: unknown;
        };
        mutation?: { text?: LogLine };
    };

    const reason = typeof d.reason === 'string' ? d.reason : '';

    return line(d.mutation === true ? 'corruptionMutation' : 'corruption', {
        points: num(d.points),
        total: num(d.total),
        threshold: num(d.threshold),
        hasReason: reason ? 'yes' : 'no',
        reason,
        testState: !test
            ? 'none'
            : test.outcome === 'success' || test.outcome === 'critical'
              ? 'passed'
              : 'failed',
        roll: num(test?.roll),
        target: num(test?.target),
        sl: num(test?.sl),
        ...(mutation?.text ? { mutationText: mutation.text } : {}),
    });
};
