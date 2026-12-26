import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import type { ClientBattleDelta } from '@/types/api';
import type { MapLight } from '@/types/battle/grid';

export type LampDiff = NonNullable<ClientBattleDelta['scene']['lamps']>;

/** Null when a lamp changed its place among the others: then the list goes whole */
export function diffLamps(
    before: readonly MapLight[],
    after: readonly MapLight[]
): LampDiff | null {
    const keys = before.map((lamp) => JSON.stringify(lamp));

    const add: LampDiff['add'] = [];

    const remove: number[] = [];

    const gone = new Set<string>();

    const drop = (from: number, to: number) => {
        for (let i = from; i < to; i++) {
            remove.push(i);
            gone.add(keys[i]);
        }
    };

    let next = 0;

    for (const [index, lamp] of after.entries()) {
        const key = JSON.stringify(lamp);

        const at = keys.indexOf(key, next);

        if (at >= 0) {
            drop(next, at);
            next = at + 1;
        } else if (gone.has(key)) return null;
        else add.push([index, lamp]);
    }

    drop(next, keys.length);

    return add.some(([, lamp]) => gone.has(JSON.stringify(lamp))) ||
        jsonEqual(before, after)
        ? null
        : { add, remove };
}

export function applyLampDiff(
    lamps: readonly MapLight[],
    { add, remove }: LampDiff
): MapLight[] {
    const gone = new Set(remove);

    const out = lamps.filter((_, i) => !gone.has(i));

    for (const [index, lamp] of add) out.splice(index, 0, lamp);

    return out;
}
