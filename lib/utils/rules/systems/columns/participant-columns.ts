import { getAtPath, setAtPath } from './stored-columns';

import {
    composition,
    type SystemSelection,
} from '@/lib/utils/rules/systems/catalog';
import { SYSTEM_META, type SystemMeta } from '@/lib/utils/rules/systems/meta';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { BattleParticipant } from '@/types/battle';

type ColumnMeta = NonNullable<SystemMeta['participantColumns']>[number];

interface ParticipantColumn extends ColumnMeta {
    module: string;
    /** Key of the slot `path` is read in: the base the module requires, or the base itself */
    slotKey: string;
    legacy?: true;
}

type Columns<C> = readonly { readonly column: C }[];

export type ParticipantColumnName = (typeof SYSTEM_META)[number] extends infer M
    ?
          | (M extends {
                readonly participantColumns: Columns<infer C extends string>;
            }
                ? C
                : never)
          | (M extends {
                readonly legacyColumns: Columns<infer L extends string>;
            }
                ? L
                : never)
    : never;

export type ModuleColumns = Record<ParticipantColumnName, number>;

type Slot = SystemSlot | undefined;

const COLUMNS: readonly ParticipantColumn[] = (
    SYSTEM_META as readonly SystemMeta[]
).flatMap(({ module, requires, participantColumns = [], legacyColumns = [] }) =>
    [
        ...participantColumns,
        ...legacyColumns.map((c) => ({ ...c, legacy: true as const })),
    ].map((c) => ({
        ...c,
        module,
        slotKey: requires?.[0] ?? module,
    }))
);

const mapColumns = <T>(
    of: (column: ParticipantColumn) => T
): Record<ParticipantColumnName, T> =>
    Object.fromEntries(COLUMNS.map((c) => [c.column, of(c)])) as Record<
        ParticipantColumnName,
        T
    >;

export const MODULE_COLUMN_SELECT = mapColumns(() => true as const);

export const MODULE_COLUMN_SQL_TYPES = mapColumns((c) => c.sqlType);

function storedValue(slot: Slot, c: ParticipantColumn): number | undefined {
    const value =
        slot?.key === c.slotKey ? getAtPath(slot.data, c.path) : undefined;

    return typeof value === 'number' ? value : undefined;
}

export const moduleColumnsOf = (slot: Slot): ModuleColumns =>
    mapColumns((c) => Math.round(storedValue(slot, c) ?? 0));

/** `column`: the build before this one writes only the column, so it wins; `slot`: the column only fills a value the slot lacks */
export type ColumnSource = 'column' | 'slot';

const COLUMN_SOURCE: ColumnSource = 'column';

/** Same reference when the slot already agrees; a slot of another base is left alone, and 0 never creates one */
export const slotWithColumns = (
    slot: Slot,
    columns: Partial<ModuleColumns>,
    source: ColumnSource = COLUMN_SOURCE
): Slot =>
    COLUMNS.reduce<Slot>((acc, c) => {
        if (acc && acc.key !== c.slotKey) return acc;

        const value = columns[c.column as ParticipantColumnName];

        const stored = storedValue(acc, c);

        const settled =
            stored === undefined
                ? !value
                : source === 'slot' || value === undefined || stored === value;

        return settled
            ? acc
            : { key: c.slotKey, data: setAtPath(acc?.data, c.path, value) };
    }, slot);

const columnOf = (name: string): ParticipantColumn | undefined =>
    COLUMNS.find((c) => c.column === name);

/** The live value behind a module column, unrounded */
export function columnValueOf(p: BattleParticipant, name: string): number {
    const column = columnOf(name);

    return (column && storedValue(p.battleData.system, column)) ?? 0;
}

/** Whether the module keeps an entry in the slot: a builder step writes one, so a composition without the module has none */
export function carriesColumn(p: BattleParticipant, name: string): boolean {
    const column = columnOf(name);

    const slot = p.battleData.system;

    return (
        !!column &&
        slot?.key === column.slotKey &&
        getAtPath(slot.data, column.path.slice(0, -1)) !== undefined
    );
}

export function withColumnValue(
    p: BattleParticipant,
    name: string,
    value: number
): BattleParticipant {
    const column = columnOf(name);

    const slot = p.battleData.system;

    if (!column || (slot && slot.key !== column.slotKey)) return p;

    return {
        ...p,
        battleData: {
            ...p.battleData,
            system: {
                key: column.slotKey,
                data: setAtPath(slot?.data, column.path, value),
            },
        },
    };
}

/** Tabs opened before the values moved into the slot still read them in `combatStats`; responses keep that copy for one release */
export function columnMirror(rules: {
    system: SystemSelection;
}): (p: BattleParticipant) => BattleParticipant {
    const { base, modules } = composition(rules.system);

    const active = COLUMNS.filter(
        ({ module, legacy }) =>
            !legacy && (module === base || modules.includes(module))
    );

    if (active.length === 0) return (p) => p;

    return (p) => ({
        ...p,
        combatStats: {
            ...p.combatStats,
            ...Object.fromEntries(
                active.map((c) => [
                    c.column,
                    storedValue(p.battleData.system, c) ?? 0,
                ])
            ),
        },
    });
}
