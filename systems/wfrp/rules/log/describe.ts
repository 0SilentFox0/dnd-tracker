import type { LogLine, TextRef } from '@/types/text';

const num = (v: unknown) => (typeof v === 'number' ? v : 0);

const yes = (v: unknown) => (v ? 'yes' : 'no');

const line = (
    key: string,
    params?: TextRef['params']
): TextRef => ({ message: `rest.log.${key}`, params });

export function describeWfrpLog(
    kind: string,
    d: Record<string, unknown>
): LogLine | null {
    switch (kind) {
        case 'test':
            return line('test', {
                label: String(d.label ?? ''),
                roll: num(d.roll),
                target: num(d.target),
                sl: num(d.sl),
                outcome: String(d.outcome),
                reversed: yes(d.reversed),
                auto:
                    d.auto === 'success' || d.auto === 'failure'
                        ? d.auto
                        : 'none',
                difficulty: String(d.difficulty),
            });
        case 'advance':
            return d.undo
                ? line('advanceUndo', {
                      kind: String(d.kind),
                      key: String(d.key),
                      from: num(d.from),
                      to: num(d.to),
                      cost: num(d.cost),
                  })
                : null;
        case 'career_set':
            return line('careerSet', { name: String(d.name ?? '') });
        case 'career_advance':
            return line('careerAdvance', { tier: num(d.tier) });
        case 'downtime':
            return line(d.undo ? 'downtimeUndo' : 'downtime', {
                days: num(d.days),
            });
        case 'corruption':
            if (d.undo) return line('corruptionUndo');

            return d.settle === true
                ? line('corruptionSettled', {
                      purged: num(d.purged),
                      total: num(d.total),
                      ailments: num(d.ailments),
                  })
                : describeGrant(d);
        default:
            return null;
    }
}

function describeGrant(d: Record<string, unknown>): TextRef {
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
}
