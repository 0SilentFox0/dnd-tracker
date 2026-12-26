import { isRecord } from '@/lib/utils/common/records/is-record';

export type Rows = readonly unknown[];

const idOf = (row: unknown) =>
    isRecord(row) && typeof row.id === 'string' ? row.id : undefined;

/** An empty list has them too */
export const allHaveIds = (rows: Rows) =>
    rows.every((row) => idOf(row) !== undefined);

export const hasIds = (rows: Rows) => rows.length > 0 && allHaveIds(rows);

/** The key of each row by place. Ability ids may repeat, so the n-th row of an id is a row of its own; no id is no key */
export function rowKeys(rows: Rows): (string | undefined)[] {
    const seen = new Map<string, number>();

    return rows.map((row) => {
        const id = idOf(row);

        if (id === undefined) return undefined;

        const n = seen.get(id) ?? 0;

        seen.set(id, n + 1);

        return `${n}:${id}`;
    });
}

/** Rows without an id are left out: nothing can be looked up by the lack of one */
export const rowsByKey = (rows: Rows): Map<string, unknown> => {
    const keys = rowKeys(rows);

    return new Map(
        rows.flatMap((row, i) =>
            keys[i] === undefined ? [] : [[keys[i], row] as const]
        )
    );
};

/** Lays `change` over the rows `over` knows; every other row stays as it is, new ones go last */
export function overlayRows(
    rows: Rows,
    over: Rows,
    change: (row: unknown, next: unknown, key: string) => unknown
): unknown[] {
    const keys = rowKeys(rows);

    const next = rowsByKey(over);

    return [
        ...rows.map((row, i) => {
            const key = keys[i];

            return key !== undefined && next.has(key)
                ? change(row, next.get(key), key)
                : row;
        }),
        ...[...next].filter(([key]) => !keys.includes(key)).map(([, r]) => r),
    ];
}
