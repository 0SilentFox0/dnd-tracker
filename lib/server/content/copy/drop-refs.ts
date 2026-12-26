import type { BundleRow } from '@/lib/server/templates/bundle';
import { isRecord } from '@/lib/utils/common/records/is-record';
import { parseItemRef } from '@/lib/utils/items/ref';

const DROPPED = Symbol('dropped');

const isDropped = (s: string, drop: ReadonlySet<string>) => {
    if (drop.has(s)) return true;

    const ref = parseItemRef(s);

    return !!ref && (drop.has(ref.baseId) || drop.has(ref.propertyId ?? ''));
};

function stripRecord(
    value: Record<string, unknown>,
    drop: ReadonlySet<string>
): Record<string, unknown> {
    if (value.type === 'itemStats' && typeof value.value === 'string') {
        try {
            return {
                ...value,
                value: JSON.stringify(strip(JSON.parse(value.value), drop)),
            };
        } catch {
            console.warn('[content-copy] malformed itemStats left unchanged');
        }
    }

    return Object.fromEntries(
        Object.entries(value)
            .filter(([k]) => !drop.has(k))
            .map(([k, v]) => {
                const s = strip(v, drop);

                return [k, s === DROPPED ? null : s];
            })
    );
}

function strip(value: unknown, drop: ReadonlySet<string>): unknown {
    if (typeof value === 'string')
        return isDropped(value, drop) ? DROPPED : value;

    if (Array.isArray(value))
        return value.map((v) => strip(v, drop)).filter((v) => v !== DROPPED);

    return isRecord(value) && !(value instanceof Date)
        ? stripRecord(value, drop)
        : value;
}

/** Nulls FK columns / JSON values pointing at dropped ids and removes them from lists and map keys. */
export function dropRefs(
    { id, ...rest }: BundleRow,
    drop: ReadonlySet<string>
): BundleRow {
    return { id, ...stripRecord(rest, drop) };
}
