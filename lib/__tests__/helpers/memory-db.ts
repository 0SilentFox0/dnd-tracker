import { Prisma } from '@prisma/client';

import {
    checkQuery,
    columnOf,
    columnsOf,
    delegateOfType,
    type Field,
    matches,
    modelOf,
    plain,
    type Query,
    refuse,
    relationOf,
    type Row,
    sorted,
    uniqueKeysOf,
} from './memory-db-query';

/** What the column keeps of a written value */
function stored(name: string, field: Field, value: unknown): unknown {
    if (value === Prisma.JsonNull) return null;

    if (value === null || value === Prisma.DbNull) {
        if (field.isRequired) refuse(`${name}.${field.name} cannot be null`);

        return null;
    }

    if (plain(value) && field.type !== 'Json')
        refuse(`unsupported write to ${name}.${field.name}`);

    return value instanceof Date ? value : JSON.parse(JSON.stringify(value));
}

function defaultOf(name: string, field: Field, id: string): unknown {
    if (field.isUpdatedAt) return new Date();

    if (field.hasDefaultValue) {
        const value = field.default;

        if (plain(value)) return value.name === 'now' ? new Date() : id;

        return field.type === 'Json' ? JSON.parse(String(value)) : value;
    }

    if (field.isRequired) refuse(`${name}.${field.name} is required`);

    return null;
}

function newRow(name: string, data: Row, id: string): Row {
    Object.keys(data).forEach((key) => columnOf(name, key));

    return Object.fromEntries(
        columnsOf(name).map((f) => [
            f.name,
            data[f.name] === undefined
                ? defaultOf(name, f, id)
                : stored(name, f, data[f.name]),
        ])
    );
}

type Change = [column: string, next: (row: Row) => unknown];

/** The columns that a change writes, as functions of the old row */
const changeOf = (name: string, data: Row): Change[] =>
    Object.entries(data).flatMap(([key, value]): Change[] => {
        const field = columnOf(name, key);

        if (value === undefined) return [];

        if (
            field.type !== 'Json' &&
            plain(value) &&
            typeof value.increment === 'number'
        ) {
            const by = value.increment;

            return [[key, (row) => Number(row[key]) + by]];
        }

        const next = stored(name, field, value);

        return [[key, () => next]];
    });

class Tables {
    private rows = new Map<string, Row[]>();

    private ids = 0;

    private table(name: string): Row[] {
        const rows = this.rows.get(name) ?? [];

        this.rows.set(name, rows);

        return rows;
    }

    /** Restores every table when the work fails */
    async atomic<T>(work: () => T | Promise<T>): Promise<T> {
        const before = [...this.rows].map(
            ([name, rows]) => [name, rows.map((row) => ({ ...row }))] as const
        );

        try {
            return await work();
        } catch (error) {
            this.rows = new Map(before);
            throw error;
        }
    }

    private assertUnique(name: string, row: Row) {
        const taken = uniqueKeysOf(name).find((key) =>
            this.table(name).some(
                (other) =>
                    other !== row &&
                    key.every((k) => row[k] !== null && other[k] === row[k])
            )
        );

        if (taken) refuse(`${name} (${taken.join(', ')}) is taken`);
    }

    private related(name: string, row: Row, key: string, query: unknown) {
        if (key in row) return row[key];

        const field = relationOf(name, key);

        const target = delegateOfType(field.type);

        const owns = !!field.relationFromFields?.length;

        const link = owns
            ? field
            : modelOf(target).fields.find(
                  (f) =>
                      f.relationName === field.relationName &&
                      f.relationFromFields?.length
              );

        const from = String(link?.relationFromFields?.[0]);

        const to = String(link?.relationToFields?.[0]);

        if (owns && row[from] === null) return null;

        const nested = plain(query) ? (query as Query) : {};

        const rows = this.find(target, {
            ...nested,
            where: {
                ...nested.where,
                ...(owns ? { [to]: row[from] } : { [from]: row[to] }),
            },
        });

        return field.isList ? rows : (rows[0] ?? null);
    }

    private readonly parent = (name: string, row: Row, key: string) =>
        this.related(name, row, key, true) as Row | null;

    private select(name: string, where?: Row): Row[] {
        return this.table(name).filter((row) =>
            matches(name, row, where, this.parent)
        );
    }

    private shape(
        name: string,
        row: Row,
        { select, include, omit }: Query
    ): Row {
        const picked = Object.entries(select ?? include ?? {})
            .filter(([, on]) => on)
            .map(([key, query]) => [key, this.related(name, row, key, query)]);

        const own = Object.entries(select ? {} : row).filter(
            ([key]) => !omit?.[key]
        );

        return Object.fromEntries([...own, ...picked]);
    }

    private one(name: string, where?: Row): Row {
        return (
            this.select(name, where)[0] ??
            refuse(`no ${name} row`)
        );
    }

    find(name: string, query: Query = {}): Row[] {
        checkQuery(name, query);

        return sorted(this.select(name, query.where), query.orderBy)
            .slice(0, query.take)
            .map((row) => this.shape(name, row, query));
    }

    private insert(name: string, data: Row): Row {
        const row = newRow(name, data, `${name}-${++this.ids}`);

        this.assertUnique(name, row);
        this.table(name).push(row);

        return row;
    }

    private change(name: string, rows: Row[], data: Row) {
        const changes = changeOf(name, data);

        for (const row of rows) {
            for (const [key, next] of changes) row[key] = next(row);

            this.assertUnique(name, row);
        }
    }

    update(name: string, query: Query): number {
        checkQuery(name, query);

        const rows = this.select(name, query.where);

        this.change(name, rows, query.data as Row);

        return rows.length;
    }

    remove(name: string, query: Query): number {
        checkQuery(name, query);

        const gone = new Set(this.select(name, query.where));

        this.rows.set(
            name,
            this.table(name).filter((row) => !gone.has(row))
        );

        return gone.size;
    }

    delegate(name: string) {
        modelOf(name);

        const first = async (q: Query = {}) => this.find(name, q)[0] ?? null;

        const write = <T>(q: Query, work: () => T) =>
            this.atomic(() => {
                checkQuery(name, q);

                return work();
            });

        return {
            findFirst: first,
            findUnique: first,
            findUniqueOrThrow: async (q: Query) => {
                checkQuery(name, q);

                return this.shape(name, this.one(name, q.where), q);
            },
            findMany: async (q?: Query) => this.find(name, q),
            create: (q: Query) =>
                write(q, () =>
                    this.shape(name, this.insert(name, q.data as Row), q)
                ),
            createMany: (q: Query) =>
                write(q, () => ({
                    count: [q.data as Row | Row[]]
                        .flat()
                        .map((row) => this.insert(name, row)).length,
                })),
            update: (q: Query) =>
                write(q, () => {
                    const row = this.one(name, q.where);

                    this.change(name, [row], q.data as Row);

                    return this.shape(name, row, q);
                }),
            updateMany: (q: Query) =>
                write(q, () => ({ count: this.update(name, q) })),
            deleteMany: (q: Query = {}) =>
                write(q, () => ({ count: this.remove(name, q) })),
        };
    }
}

function writeResources(tables: Tables, params: unknown[]): number {
    const campaignId = params.at(-1);

    let written = 0;

    for (let i = 0; i + 3 < params.length; i += 3) {
        const [id, resources, effects] = params.slice(i, i + 3);

        written += tables.update('character', {
            where: { id, campaignId },
            data: {
                resources: JSON.parse(String(resources)),
                ...(effects != null && {
                    sheetEffects: JSON.parse(String(effects)),
                }),
            },
        });
    }

    return written;
}

const rawSql =
    (tables: Tables) =>
    async (sql: TemplateStringsArray, ...values: unknown[]) => {
        const text = sql.join('?');

        const params = values.flatMap((v) =>
            plain(v) && Array.isArray(v.values) ? v.values : [v]
        );

        if (/SELECT id, .+ FROM campaigns WHERE id = \?/.test(text))
            return tables.find('campaign', { where: { id: params[0] } });

        if (/rules->'magicLayers'.+ FROM campaigns WHERE id = \?/.test(text))
            return tables
                .find('campaign', { where: { id: params[0] } })
                .map((row) => {
                    const layers = (
                        row as { rules?: { magicLayers?: Row } | null }
                    ).rules?.magicLayers;

                    return {
                        payment: layers?.payment ?? null,
                        scale: layers?.scale ?? null,
                    };
                });

        if (/FROM characters WHERE id IN/.test(text))
            return tables.find('character', { where: { id: { in: params } } });

        if (/UPDATE characters AS c\s+SET resources/.test(text))
            return writeResources(tables, params);

        return refuse(`unknown SQL ${text}`);
    };

/**
 * Prisma over arrays. Columns, defaults, required fields, unique keys and relations come from the real schema;
 * a query it cannot answer throws. Raw SQL only for the statements in `rawSql`, no foreign keys, no isolation.
 */
export function memoryDb() {
    const tables = new Tables();

    const sql = rawSql(tables);

    const db: object = new Proxy(
        {
            $transaction: async (work: unknown) =>
                typeof work === 'function'
                    ? tables.atomic(() => work(db))
                    : refuse('$transaction of a list is unsupported'),
            $queryRaw: sql,
            $executeRaw: sql,
        } as Record<string, unknown>,
        {
            get: (own, key) =>
                typeof key === 'symbol' || key === 'then'
                    ? undefined
                    : (own[key] ??= tables.delegate(key)),
        }
    );

    return db as typeof import('@/lib/db').prisma;
}
