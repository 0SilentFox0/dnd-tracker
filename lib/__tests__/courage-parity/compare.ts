// Traces of one battle played on two sides, their differences and the table of them
import { writeFileSync } from 'node:fs';

export interface RollEvent {
    type: 'roll';
    round: number;
    actor: string;
    die: number;
    outcome: 'extra' | 'skip' | 'none';
    value: number;
    draws: number;
}

export interface UnitState {
    hp: number;
    temp: number;
    status: string;
    reaction: boolean;
    value: number;
}

export interface StepEvent {
    type: 'step';
    round: number;
    actor: string;
    extra: boolean;
    draws: number;
    order: string;
    units: Record<string, UnitState>;
}

export interface LateCheck {
    type: 'late';
    round: number;
    actor: string;
    /** The actor's number when its turn began */
    startValue: number;
    value: number;
}

export type Event = RollEvent | StepEvent | LateCheck;

export interface Trace {
    events: Event[];
    late: LateCheck[];
    error?: string;
}

export interface Diff {
    seed: number | string;
    round: number;
    participant: string;
    field: string;
    module: unknown;
    scale: unknown;
    cause: string;
}

/** Spec decision 2: a number that changed mid-turn, before the first action, asks for no check */
export const ALLOWED = 'decision-2';

type Raw = Omit<Diff, 'seed' | 'cause'>;

function eventDiffs(a: Event, b: Event): Raw[] {
    const at = { round: a.round, participant: a.actor };

    const out: Raw[] = [];

    const check = (field: string, x: unknown, y: unknown, who = a.actor) => {
        if (x !== y)
            out.push({
                ...at,
                participant: who,
                field,
                module: x,
                scale: y,
            });
    };

    check(`${a.type}.type`, a.type, b.type);

    if (a.type !== b.type) return out;

    check(`${a.type}.round`, a.round, b.round);
    check(`${a.type}.actor`, a.actor, b.actor);

    if (a.type === 'late') return out;

    const other = b as typeof a;

    check(`${a.type}.draws`, a.draws, other.draws);

    if (a.type === 'roll' && other.type === 'roll') {
        check('roll.die', a.die, other.die);
        check('roll.outcome', a.outcome, other.outcome);
        check('roll.value', a.value, other.value);
    }

    if (a.type === 'step' && other.type === 'step') {
        check('step.extra', a.extra, other.extra);
        check('step.order', a.order, other.order);

        for (const id of new Set([
            ...Object.keys(a.units),
            ...Object.keys(other.units),
        ])) {
            const x = a.units[id];

            const y = other.units[id];

            for (const key of [
                'hp',
                'temp',
                'status',
                'reaction',
                'value',
            ] as const)
                check(`step.${key}`, x?.[key], y?.[key], id);
        }
    }

    return out;
}

/** After the first difference of a battle the rest follows from it, so it carries its cause */
export function compare(
    seed: number | string,
    byModule: Trace,
    byScale: Trace
): Diff[] {
    const diffs: Diff[] = byModule.late.map((l) => ({
        seed,
        round: l.round,
        participant: l.actor,
        field: 'late check',
        module: 'asked',
        scale: 'not asked',
        cause:
            l.startValue === 0 && l.value !== 0
                ? ALLOWED
                : 'unexpected late check',
    }));

    let first: string | undefined;

    const add = (raw: Raw) => {
        diffs.push({
            seed,
            ...raw,
            cause: first ? `after ${first}` : raw.field,
        });
        first ??= raw.field;
    };

    const length = Math.min(byModule.events.length, byScale.events.length);

    for (let i = 0; i < length; i++)
        eventDiffs(byModule.events[i], byScale.events[i]).forEach(add);

    const end = { round: 0, participant: '-' };

    if (byModule.events.length !== byScale.events.length)
        add({
            ...end,
            field: 'events.count',
            module: byModule.events.length,
            scale: byScale.events.length,
        });

    // a battle that broke proves nothing, even when both sides broke alike
    if (byModule.error || byScale.error)
        add({
            ...end,
            field: 'exception',
            module: byModule.error ?? '',
            scale: byScale.error ?? '',
        });

    return diffs;
}

export const unexpected = (diffs: readonly Diff[]): Diff[] =>
    diffs.filter((d) => d.cause !== ALLOWED);

const cell = (value: unknown) => String(value).replaceAll('|', '\\|');

/** Writes the table of differences grouped by cause when `PARITY_REPORT` names a file */
export function writeReport(diffs: readonly Diff[], suffix = ''): void {
    const path = process.env.PARITY_REPORT;

    if (!path) return;

    const groups = new Map<string, Diff[]>();

    for (const d of diffs)
        groups.set(d.cause, [...(groups.get(d.cause) ?? []), d]);

    const lines = [
        '# Morale module against the courage scale',
        '',
        `Differences: ${diffs.length}, of them allowed (${ALLOWED}): ${diffs.length - unexpected(diffs).length}`,
    ];

    for (const [cause, list] of [...groups].sort(
        (a, b) => b[1].length - a[1].length
    )) {
        lines.push(
            '',
            `## ${cause} (${list.length})`,
            '',
            '| seed | round | participant | field | module | scale |',
            '|---|---|---|---|---|---|',
            ...list.map(
                (d) =>
                    `| ${[d.seed, d.round, d.participant, d.field, d.module, d.scale].map(cell).join(' | ')} |`
            )
        );
    }

    writeFileSync(
        suffix ? path.replace(/(\.md)?$/, `.${suffix}.md`) : path,
        `${lines.join('\n')}\n`
    );
}
