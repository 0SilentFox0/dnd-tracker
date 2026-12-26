// What the morale module answered, recorded before it was removed: one compact trace per case
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import type { Event, LateCheck, Trace, UnitState } from './compare';

/** Set only while the module exists, to write the files anew */
export const RECORDING = !!process.env.PARITY_RECORD;

type Unit = [number, number, string, number, number];

type Row =
    | ['r', number, string, number, 'extra' | 'skip' | 'none', number, number]
    | ['s', number, string, number, number, string | 0, Record<string, Unit>]
    | ['l', number, string, number, number];

interface Packed {
    e: Row[];
    l?: [number, string, number, number][];
    x?: string;
}

interface File {
    cases: Record<string, number>;
    traces: Packed[];
}

const packUnit = (u: UnitState): Unit => [
    u.hp,
    u.temp,
    u.status,
    u.reaction ? 1 : 0,
    u.value,
];

/** A step keeps only the units that changed since the step before */
function pack({ events, late, error }: Trace): Packed {
    let order = '';

    const last: Record<string, string> = {};

    const e = events.map((event): Row => {
        const { round, actor } = event;

        if (event.type === 'late')
            return ['l', round, actor, event.startValue, event.value];

        if (event.type === 'roll')
            return [
                'r',
                round,
                actor,
                event.die,
                event.outcome,
                event.value,
                event.draws,
            ];

        const changed: Record<string, Unit> = {};

        for (const [id, state] of Object.entries(event.units)) {
            const unit = packUnit(state);

            const text = JSON.stringify(unit);

            if (last[id] !== text) changed[id] = unit;

            last[id] = text;
        }

        const next = event.order === order ? 0 : event.order;

        order = event.order;

        return [
            's',
            round,
            actor,
            event.extra ? 1 : 0,
            event.draws,
            next,
            changed,
        ];
    });

    return {
        e,
        ...(late.length && {
            l: late.map((c): [number, string, number, number] => [
                c.round,
                c.actor,
                c.startValue,
                c.value,
            ]),
        }),
        ...(error && { x: error }),
    };
}

const lateOf = (
    round: number,
    actor: string,
    startValue: number,
    value: number
): LateCheck => ({ type: 'late', round, actor, startValue, value });

function unpack({ e, l = [], x }: Packed): Trace {
    let order = '';

    const units: Record<string, UnitState> = {};

    const events = e.map((row): Event => {
        if (row[0] === 'l') return lateOf(row[1], row[2], row[3], row[4]);

        if (row[0] === 'r') {
            const [, round, actor, die, outcome, value, draws] = row;

            return { type: 'roll', round, actor, die, outcome, value, draws };
        }

        const [, round, actor, extra, draws, next, changed] = row;

        if (next !== 0) order = next;

        for (const [id, [hp, temp, status, reaction, value]] of Object.entries(
            changed
        ))
            units[id] = { hp, temp, status, reaction: !!reaction, value };

        return {
            type: 'step',
            round,
            actor,
            extra: !!extra,
            draws,
            order,
            units: Object.fromEntries(
                order.split(',').map((id) => [id, { ...units[id] }])
            ),
        };
    });

    return {
        events,
        late: l.map((c) => lateOf(...c)),
        ...(x !== undefined && { error: x }),
    };
}

const pathOf = (name: string) =>
    join(process.cwd(), 'lib/__tests__/courage-parity', `${name}.json`);

export function recording(name: string) {
    const file: File = RECORDING
        ? { cases: {}, traces: [] }
        : (JSON.parse(readFileSync(pathOf(name), 'utf8')) as File);

    const known = new Map<string, number>();

    return {
        take(key: string, trace: Trace): void {
            if (key in file.cases) throw new Error(`two cases named ${key}`);

            const packed = pack(trace);

            const text = JSON.stringify(packed);

            const index = known.get(text) ?? file.traces.push(packed) - 1;

            known.set(text, index);
            file.cases[key] = index;
        },
        get(key: string): Trace {
            const index = file.cases[key];

            if (index === undefined) throw new Error(`no record of ${key}`);

            return unpack(file.traces[index]);
        },
        write(): void {
            if (RECORDING)
                writeFileSync(pathOf(name), `${JSON.stringify(file)}\n`);
        },
    };
}

export type Recording = ReturnType<typeof recording>;
