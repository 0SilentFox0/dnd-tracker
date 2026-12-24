import { Prisma } from '@prisma/client';

export type Row = Record<string, unknown>;

export type Query = {
    where?: Row;
    select?: Row;
    include?: Row;
    omit?: Row;
    orderBy?: Row | Row[];
    take?: number;
    data?: Row | Row[];
};

export const refuse = (what: string): never => {
    throw new Error(`memory db: ${what}`);
};

const lower = (name: string) => name[0].toLowerCase() + name.slice(1);

const MODELS = new Map(
    Prisma.dmmf.datamodel.models.map((m) => [lower(m.name), m])
);

export const modelOf = (name: string) =>
    MODELS.get(name) ?? refuse(`no model ${name}`);

export const delegateOfType = lower;

export type Field =
    (typeof Prisma.dmmf.datamodel.models)[number]['fields'][number];

export const columnsOf = (name: string) =>
    modelOf(name).fields.filter((f) => f.kind !== 'object');

export const columnOf = (name: string, key: string): Field =>
    columnsOf(name).find((f) => f.name === key) ??
    refuse(`no column ${name}.${key}`);

export const relationOf = (name: string, key: string): Field =>
    modelOf(name).fields.find((f) => f.name === key && f.kind === 'object') ??
    refuse(`no relation ${name}.${key}`);

/** Column sets that no two rows may share */
export const uniqueKeysOf = (name: string): readonly (readonly string[])[] => {
    const { fields, primaryKey, uniqueFields } = modelOf(name);

    return [
        ...fields.filter((f) => f.isId || f.isUnique).map((f) => [f.name]),
        ...(primaryKey ? [primaryKey.fields] : []),
        ...uniqueFields,
    ];
};

export const plain = (value: unknown): value is Row =>
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    !(value instanceof Date);

const comparable = (value: unknown) =>
    value instanceof Date ? value.getTime() : value;

const isIn = (want: unknown): want is { in: unknown[] } =>
    plain(want) && Array.isArray(want.in) && Object.keys(want).length === 1;

const listOf = (value: unknown) =>
    (Array.isArray(value) ? value : [value]) as Row[];

const targetOf = (relation: Field) => delegateOfType(relation.type);

const isRelation = (name: string, key: string) =>
    modelOf(name).fields.some((f) => f.name === key && f.kind === 'object');

/** `related` finds the row behind a relation to one */
export const matches = (
    name: string,
    row: Row,
    where: Row = {},
    related: (name: string, row: Row, key: string) => Row | null
): boolean =>
    Object.entries(where).every(([key, want]) => {
        if (want === undefined) return true;

        const all = (w: Row) => matches(name, row, w, related);

        if (key === 'AND') return listOf(want).every(all);

        if (key === 'OR') return listOf(want).some(all);

        if (isRelation(name, key)) {
            const other = related(name, row, key);

            return (
                !!other &&
                matches(
                    targetOf(relationOf(name, key)),
                    other,
                    want as Row,
                    related
                )
            );
        }

        const value = comparable(row[key]);

        return isIn(want)
            ? want.in.some((w) => comparable(w) === value)
            : comparable(want) === value;
    });

function checkRelationFilter(name: string, key: string, want: unknown): void {
    const relation = relationOf(name, key);

    if (relation.isList || !plain(want))
        return refuse(`unsupported filter on ${name}.${key}`);

    checkWhere(targetOf(relation), want);
}

function checkWhere(name: string, where: Row = {}): void {
    for (const [key, want] of Object.entries(where)) {
        if (want === undefined) continue;

        if (key === 'AND' || key === 'OR') {
            listOf(want).forEach((w) => checkWhere(name, w));
            continue;
        }

        if (isRelation(name, key)) {
            checkRelationFilter(name, key, want);
            continue;
        }

        const { isRequired } = columnOf(name, key);

        if (want === null && isRequired)
            refuse(`${name}.${key} is never null, the filter is refused`);

        if ((plain(want) && !isIn(want)) || Array.isArray(want))
            refuse(`unsupported filter on ${name}.${key}`);
    }
}

function checkShape(name: string, { select, include, omit }: Query): void {
    if (select && include) refuse('select and include exclude each other');

    if (select && omit) refuse('select and omit exclude each other');

    for (const key of Object.keys(omit ?? {})) columnOf(name, key);

    for (const key of Object.keys(include ?? {})) relationOf(name, key);

    for (const key of Object.keys(select ?? {}))
        if (!modelOf(name).fields.some((f) => f.name === key))
            refuse(`no field ${name}.${key}`);
}

const QUERY_ARGS = [
    'where',
    'select',
    'include',
    'omit',
    'orderBy',
    'take',
    'data',
];

/** Everything about a query that can be wrong whatever the rows are */
export function checkQuery(name: string, query: Query): void {
    const unknown = Object.entries(query).find(
        ([key, value]) => value !== undefined && !QUERY_ARGS.includes(key)
    );

    if (unknown) refuse(`unsupported argument ${unknown[0]}`);

    if (query.take !== undefined && query.take < 0)
        refuse('take from the end is unsupported');

    checkWhere(name, query.where);
    checkShape(name, query);

    for (const [key, direction] of listOf(query.orderBy ?? []).flatMap((o) =>
        Object.entries(o)
    )) {
        columnOf(name, key);

        if (![undefined, 'asc', 'desc'].includes(direction as string))
            refuse(`unsupported order of ${name}.${key}`);
    }
}

/** Nulls last when ascending, as in Postgres */
function compare(a: unknown, b: unknown): number {
    if (a === b) return 0;

    if (a === null) return 1;

    if (b === null) return -1;

    return (a as number) < (b as number) ? -1 : 1;
}

export function sorted(rows: Row[], orderBy: Query['orderBy']): Row[] {
    const order = listOf(orderBy ?? [])
        .flatMap((o) => Object.entries(o))
        .filter(([, direction]) => direction !== undefined);

    return [...rows].sort((a, b) => {
        for (const [key, direction] of order) {
            const by = compare(comparable(a[key]), comparable(b[key]));

            if (by !== 0) return direction === 'desc' ? -by : by;
        }

        return 0;
    });
}
