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

/** Prisma over arrays: columns, defaults, required fields and relations come from the real schema; raw SQL only for the statements listed in `raw`. */
export function memoryDb() {
    const tables = new Map<string, Row[]>();

    let ids = 0;

    const table = (name: string): Row[] => {
        const rows = tables.get(name) ?? [];

        tables.set(name, rows);

        return rows;
    };

    const defaultOf = (
        name: string,
        field: (typeof Prisma.dmmf.datamodel.models)[number]['fields'][number]
    ): unknown => {
        if (field.isUpdatedAt) return new Date();

        if (field.hasDefaultValue) {
            const value = field.default;

            if (plain(value))
                return value.name === 'now' ? new Date() : `${name}-${++ids}`;

            return field.type === 'Json' ? JSON.parse(String(value)) : value;
        }

        if (field.isRequired)
            throw new Error(`memory db: ${name}.${field.name} is required`);

        return null;
    };

    const insert = (name: string, data: Row): Row => {
        const { fields } = modelOf(name);

        const unknown = Object.keys(data).find(
            (key) => !fields.some((f) => f.name === key && f.kind !== 'object')
        );

        if (unknown) throw new Error(`memory db: no column ${name}.${unknown}`);

        const row = Object.fromEntries(
            fields
                .filter((f) => f.kind !== 'object')
                .map((f) => [
                    f.name,
                    data[f.name] === undefined
                        ? defaultOf(name, f)
                        : stored(data[f.name]),
                ])
        );

        table(name).push(row);

        return row;
    };

    const related = (name: string, row: Row, key: string, query: unknown) => {
        const field = modelOf(name).fields.find((f) => f.name === key);

        if (!field) throw new Error(`memory db: no field ${name}.${key}`);

        if (field.kind !== 'object') return row[key];

        const target = lower(field.type);

        const from = field.relationFromFields?.length
            ? field
            : modelOf(target).fields.find(
                  (f) =>
                      f.relationName === field.relationName &&
                      f.relationFromFields?.length
              );

        const [own, other] =
            from === field
                ? [from.relationFromFields?.[0], from.relationToFields?.[0]]
                : [from?.relationToFields?.[0], from?.relationFromFields?.[0]];

        const nested = plain(query) ? (query as Query) : {};

        const rows = find(target, {
            ...nested,
            where: { ...nested.where, [String(other)]: row[String(own)] },
        });

        return field.isList ? rows : (rows[0] ?? null);
    };

    const shape = (name: string, row: Row, { select, include }: Query): Row => {
        const picked = Object.entries(select ?? include ?? {})
            .filter(([, on]) => on)
            .map(([key, query]) => [key, related(name, row, key, query)]);

        return { ...(select ? {} : row), ...Object.fromEntries(picked) };
    };

    const find = (name: string, query: Query = {}): Row[] =>
        table(name)
            .filter((row) => matches(row, query.where))
            .slice(0, query.take)
            .map((row) => shape(name, row, query));

    const change = (name: string, row: Row, data: Row) => {
        for (const [key, value] of Object.entries(data)) {
            if (value === undefined) continue;

            row[key] =
                plain(value) && typeof value.increment === 'number'
                    ? Number(row[key]) + value.increment
                    : stored(value);
        }
    };

    const updateMany = (name: string, { where, data }: Query) => {
        const rows = table(name).filter((row) => matches(row, where));

        for (const row of rows) change(name, row, data as Row);

        return rows;
    };

    const first = async (name: string, query: Query) =>
        find(name, query)[0] ?? null;

    const orThrow = (name: string, row: Row | null | undefined): Row => {
        if (!row) throw new Error(`memory db: no ${name} row`);

        return row;
    };

    const delegate = (name: string) => ({
        findFirst: (q: Query) => first(name, q),
        findUnique: (q: Query) => first(name, q),
        findUniqueOrThrow: async (q: Query) =>
            orThrow(name, await first(name, q)),
        findMany: async (q?: Query) => find(name, q),
        create: async (q: Query) =>
            shape(name, insert(name, q.data as Row), q),
        createMany: async ({ data }: Query) => ({
            count: (data as Row[]).map((row) => insert(name, row)).length,
        }),
        update: async (q: Query) =>
            shape(name, orThrow(name, updateMany(name, q)[0]), q),
        updateMany: async (q: Query) => ({ count: updateMany(name, q).length }),
        deleteMany: async ({ where }: Query = {}) => {
            const rows = table(name);

            const kept = rows.filter((row) => !matches(row, where));

            tables.set(name, kept);

            return { count: rows.length - kept.length };
        },
    });

    const raw = async (sql: TemplateStringsArray, ...values: unknown[]) => {
        const text = sql.join('?');

        const params = values.flatMap((v) =>
            plain(v) && Array.isArray(v.values) ? v.values : [v]
        );

        if (/SELECT id FROM campaigns WHERE id = \?/.test(text))
            return find('campaign', { where: { id: params[0] } });

        if (/FROM characters WHERE id IN/.test(text))
            return find('character', { where: { id: { in: params } } });

        if (/UPDATE characters AS c\s+SET resources/.test(text)) {
            const campaignId = params.pop();

            let written = 0;

            for (let i = 0; i < params.length; i += 3) {
                const [id, resources, effects] = params.slice(i, i + 3);

                written += updateMany('character', {
                    where: { id, campaignId },
                    data: {
                        resources: JSON.parse(String(resources)),
                        ...(effects != null && {
                            sheetEffects: JSON.parse(String(effects)),
                        }),
                    },
                }).length;
            }

            return written;
        }

        throw new Error(`memory db: unknown SQL ${text}`);
    };

    const db: object = new Proxy(
        {
            $transaction: async (work: (tx: object) => unknown) => work(db),
            $queryRaw: raw,
            $executeRaw: raw,
        } as Record<string, unknown>,
        {
            get: (own, key) =>
                typeof key === 'symbol' || key === 'then'
                    ? undefined
                    : (own[key] ??= delegate(modelOf(key) && key)),
        }
    );

    return db as typeof import('@/lib/db').prisma;
}
