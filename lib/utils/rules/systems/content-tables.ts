import {
    type ColumnRefMeta,
    type ContentTableMeta,
    type DetachRefMeta,
    SYSTEM_META,
    type SystemMeta,
} from '@/lib/utils/rules/systems/meta';

/** Core tables with their place in bundle order; module tables slot in between by their own `order` */
export const CORE_TABLE_ORDER = {
    spellGroups: 0,
    races: 1,
    classes: 2,
    feats: 3,
    units: 6,
    spells: 7,
    artifacts: 100,
    tracks: 101,
} as const;

type CoreTableKey = keyof typeof CORE_TABLE_ORDER;

type ModuleTableKey = Extract<
    (typeof SYSTEM_META)[number],
    { contentTables: readonly unknown[] }
>['contentTables'][number]['key'];

export type ModuleDelegate = Extract<
    (typeof SYSTEM_META)[number],
    { contentTables: readonly unknown[] }
>['contentTables'][number]['delegate'];

export type SyncTableScope =
    CoreTableKey | ModuleTableKey;

const metas = SYSTEM_META as readonly SystemMeta[];

/** Tables the modules add, in bundle order */
export const MODULE_CONTENT_TABLES: readonly ContentTableMeta[] = metas
    .flatMap((m) => m.contentTables ?? [])
    .sort((a, b) => a.order - b.order);

export const MODULE_DETACH_REFS: readonly DetachRefMeta[] = metas.flatMap(
    (m) => m.detachRefs ?? []
);

export const MODULE_COLUMN_REFS: readonly ColumnRefMeta[] = metas.flatMap(
    (m) => m.columnRefs ?? []
);

export const SYNC_TABLE_SCOPES: readonly SyncTableScope[] = [
    ...Object.entries(CORE_TABLE_ORDER).map(([key, order]) => ({ key, order })),
    ...MODULE_CONTENT_TABLES,
]
    .sort((a, b) => a.order - b.order)
    .map((t) => t.key as SyncTableScope);

/** Content kind slug → table key for the kinds whose slug differs from their table */
export const MODULE_TABLE_KEY_OF_KIND: Readonly<Record<string, string>> =
    Object.fromEntries(
        MODULE_CONTENT_TABLES.filter((t) => t.kind).map((t) => [t.kind, t.key])
    );
