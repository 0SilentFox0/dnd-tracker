import { isRecord } from '@/lib/utils/common/records/is-record';
import {
    getAtPath,
    omitAtPath,
    STORED_COLUMN_ENTRIES,
} from '@/lib/utils/rules/systems/columns/stored-columns';
import type { SystemData } from '@/lib/utils/rules/systems/slot';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';

/** For loaders without a ruleset; same rule as the d20 codec: stored value, else the column. */
export function withStoredColumns<T extends object>(row: T): T {
    const stored = (row as { characteristics?: unknown }).characteristics;

    if (!isRecord(stored)) return row;

    const picked = Object.fromEntries(
        STORED_COLUMN_ENTRIES.flatMap(({ column, path }) => {
            const value = getAtPath(stored, path);

            return typeof value === 'number' || typeof value === 'boolean'
                ? [[column, value]]
                : [];
        })
    );

    return Object.keys(picked).length > 0 ? { ...row, ...picked } : row;
}

/** Flat statblock for exports and packs: the stored values move out of `characteristics`, which stays only when something else is in it. */
export function flattenStoredColumns<T extends object>(row: T): T {
    const flat = withStoredColumns(row) as T & { characteristics?: unknown };

    if (!isRecord(flat.characteristics)) return flat;

    const rest = STORED_COLUMN_ENTRIES.reduce<Record<string, unknown>>(
        (acc, { path }) => omitAtPath(acc, path),
        flat.characteristics
    );

    if (rest === flat.characteristics) return flat;

    return {
        ...flat,
        characteristics: Object.keys(rest).length > 0 ? rest : null,
    };
}

export function withColumnView<T extends object>(
    row: T,
    system: RuleSystemDefinition
): T {
    const view = system.characteristics.columnView;

    if (!view || !('characteristics' in row)) return row;

    return { ...row, ...view.read(row as { characteristics?: unknown }) };
}

/** Response shape: the statblock stays flat, the view keys leave `characteristics` (only for systems with a columnView). */
export function columnViewDto<T extends object>(
    row: T,
    system: RuleSystemDefinition
): T {
    const view = system.characteristics.columnView;

    const flat = withStoredColumns(withColumnView(row, system)) as T & {
        characteristics?: unknown;
    };

    if (!view || !isRecord(flat.characteristics)) return flat;

    const rest = STORED_COLUMN_ENTRIES.reduce<Record<string, unknown>>(
        (acc, { path }) => omitAtPath(acc, path),
        Object.fromEntries(
            Object.entries(flat.characteristics).filter(
                ([key]) => !view.columns.includes(key)
            )
        )
    );

    return {
        ...flat,
        characteristics: Object.keys(rest).length > 0 ? rest : null,
    };
}

export function splitColumnView(
    data: Record<string, unknown>,
    system: RuleSystemDefinition,
    prev?: unknown
): {
    characteristics: SystemData | undefined;
    columns: Record<string, number>;
} {
    const view = system.characteristics.columnView;

    const columns = Object.fromEntries(
        (view?.columns ?? []).flatMap((column) =>
            typeof data[column] === 'number'
                ? [[column, data[column] as number]]
                : []
        )
    );

    if (!view || Object.keys(columns).length === 0)
        return { characteristics: undefined, columns };

    return {
        characteristics: view.write(columns, isRecord(prev) ? prev : {}),
        columns,
    };
}
