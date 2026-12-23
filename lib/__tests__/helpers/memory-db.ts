import { Prisma } from '@prisma/client';

type Row = Record<string, unknown>;

type Query = {
    where?: Row;
    select?: Row;
    include?: Row;
    take?: number;
    data?: Row | Row[];
};

const lower = (name: string) => name[0].toLowerCase() + name.slice(1);

const MODELS = new Map(
    Prisma.dmmf.datamodel.models.map((m) => [lower(m.name), m])
);

const modelOf = (name: string) => {
    const model = MODELS.get(name);

    if (!model) throw new Error(`memory db: no model ${name}`);

    return model;
};

const plain = (value: unknown): value is Row =>
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    !(value instanceof Date);

const matches = (row: Row, where: Row = {}): boolean =>
    Object.entries(where).every(([key, want]) => {
        if (want === undefined) return true;

        if (key === 'OR') return (want as Row[]).some((w) => matches(row, w));

        if (plain(want)) {
            if (Array.isArray(want.in)) return want.in.includes(row[key]);

            throw new Error(`memory db: unsupported filter on ${key}`);
        }

        return row[key] === want;
    });

const stored = (value: unknown) =>
    value instanceof Date ? value : JSON.parse(JSON.stringify(value));

type Field = (typeof Prisma.dmmf.datamodel.models)[number]['fields'][number];

const columnsOf = (name: string) =>
    modelOf(name).fields.filter((f) => f.kind !== 'object');

function defaultOf(name: string, field: Field, id: string): unknown {
    if (field.isUpdatedAt) return new Date();

    if (field.hasDefaultValue) {
        const value = field.default;

        if (plain(value)) return value.name === 'now' ? new Date() : id;

        return field.type === 'Json' ? JSON.parse(String(value)) : value;
    }

    if (field.isRequired)
        throw new Error(`memory db: ${name}.${field.name} is required`);

    return null;
}

function newRow(name: string, data: Row, id: string): Row {
    const columns = columnsOf(name);

    const unknown = Object.keys(data).find(
        (key) => !columns.some((f) => f.name === key)
    );

    if (unknown) throw new Error(`memory db: no column ${name}.${unknown}`);

    return Object.fromEntries(
        columns.map((f) => [
            f.name,
            data[f.name] === undefined
                ? defaultOf(name, f, id)
                : stored(data[f.name]),
        ])
    );
}

function applyChange(row: Row, data: Row) {
    for (const [key, value] of Object.entries(data)) {
        if (value === undefined) continue;

        row[key] =
            plain(value) && typeof value.increment === 'number'
                ? Number(row[key]) + value.increment
                : stored(value);
    }
}

class Tables {
    private rows = new Map<string, Row[]>();

    private ids = 0;

    private table(name: string): Row[] {
        const rows = this.rows.get(name) ?? [];

        this.rows.set(name, rows);

        return rows;
    }

    private related(name: string, row: Row, key: string, query: unknown) {
        const field = modelOf(name).fields.find((f) => f.name === key);

        if (!field) throw new Error(`memory db: no field ${name}.${key}`);

        if (field.kind !== 'object') return row[key];

        const target = lower(field.type);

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

    private shape(name: string, row: Row, { select, include }: Query): Row {
        const picked = Object.entries(select ?? include ?? {})
            .filter(([, on]) => on)
            .map(([key, query]) => [key, this.related(name, row, key, query)]);

        return { ...(select ? {} : row), ...Object.fromEntries(picked) };
    }

    private one(name: string, query: Query): Row {
        const [row] = this.find(name, query);

        if (!row) throw new Error(`memory db: no ${name} row`);

        return row;
    }

    find(name: string, query: Query = {}): Row[] {
        return this.table(name)
            .filter((row) => matches(row, query.where))
            .slice(0, query.take)
            .map((row) => this.shape(name, row, query));
    }

    insert(name: string, data: Row): Row {
        const row = newRow(name, data, `${name}-${++this.ids}`);

        this.table(name).push(row);

        return row;
    }

    update(name: string, { where, data }: Query): number {
        const rows = this.table(name).filter((row) => matches(row, where));

        for (const row of rows) applyChange(row, data as Row);

        return rows.length;
    }

    remove(name: string, where?: Row): number {
        const rows = this.table(name);

        const kept = rows.filter((row) => !matches(row, where));

        this.rows.set(name, kept);

        return rows.length - kept.length;
    }

    delegate(name: string) {
        modelOf(name);

        const first = async (q: Query) => this.find(name, q)[0] ?? null;

        return {
            findFirst: first,
            findUnique: first,
            findUniqueOrThrow: async (q: Query) => this.one(name, q),
            findMany: async (q?: Query) => this.find(name, q),
            create: async (q: Query) =>
                this.shape(name, this.insert(name, q.data as Row), q),
            createMany: async ({ data }: Query) => ({
                count: (data as Row[]).map((row) => this.insert(name, row))
                    .length,
            }),
            update: async (q: Query) => {
                this.one(name, { where: q.where });
                this.update(name, q);

                return this.one(name, q);
            },
            updateMany: async (q: Query) => ({ count: this.update(name, q) }),
            deleteMany: async ({ where }: Query = {}) => ({
                count: this.remove(name, where),
            }),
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

        if (/SELECT id FROM campaigns WHERE id = \?/.test(text))
            return tables.find('campaign', { where: { id: params[0] } });

        if (/FROM characters WHERE id IN/.test(text))
            return tables.find('character', { where: { id: { in: params } } });

        if (/UPDATE characters AS c\s+SET resources/.test(text))
            return writeResources(tables, params);

        throw new Error(`memory db: unknown SQL ${text}`);
    };

/** Prisma over arrays: columns, defaults, required fields and relations come from the real schema; raw SQL only for the statements in `rawSql`. */
export function memoryDb() {
    const tables = new Tables();

    const sql = rawSql(tables);

    const db: object = new Proxy(
        {
            $transaction: async (work: (tx: object) => unknown) => work(db),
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
