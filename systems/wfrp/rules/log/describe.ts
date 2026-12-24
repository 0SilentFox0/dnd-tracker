import type { LogLine, TextRef } from '@/types/text';

export const num = (v: unknown) => (typeof v === 'number' ? v : 0);

const yes = (v: unknown) => (v ? 'yes' : 'no');

export const line = (key: string, params?: TextRef['params']): TextRef => ({
    message: `rest.log.${key}`,
    params,
});

export type LogDescriber = (
    kind: string,
    data: Record<string, unknown>
) => LogLine | null;

export const describeWfrpLog: LogDescriber = (kind, d) => {
    if (kind === 'test')
        return line('test', {
            label: String(d.label ?? ''),
            roll: num(d.roll),
            target: num(d.target),
            sl: num(d.sl),
            outcome: String(d.outcome),
            reversed: yes(d.reversed),
            auto:
                d.auto === 'success' || d.auto === 'failure' ? d.auto : 'none',
            difficulty: String(d.difficulty),
        });

    // `pending.settle` writes one row for everything it settled
    if (kind === 'corruption' && d.settle === true)
        return line('corruptionSettled', {
            purged: num(d.purged),
            total: num(d.total),
            ailments: num(d.ailments),
        });

    return null;
};
