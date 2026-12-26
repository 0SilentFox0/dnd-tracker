// What the morale module answered, recorded before it was removed: one compact trace per case.
// A step keeps only the units that changed since the step before.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { Event, LateCheck, Trace, UnitState } from './compare';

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

/** A case the recording does not have throws: the module is gone, nothing can be recorded anew */
export function recording(name: string) {
    const file = JSON.parse(readFileSync(pathOf(name), 'utf8')) as File;

    return {
        get(key: string): Trace {
            const index = file.cases[key];

            if (index === undefined) throw new Error(`no record of ${key}`);

            return unpack(file.traces[index]);
        },
    };
}

export type Recording = ReturnType<typeof recording>;
