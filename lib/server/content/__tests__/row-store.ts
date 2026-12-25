import { Prisma } from '@prisma/client';

type Row = Record<string, unknown>;

const JSON_NULLS = new Set<unknown>([Prisma.JsonNull, Prisma.DbNull]);

const modelOf = (delegate: string) =>
    Prisma.dmmf.datamodel.models.find(
        (m) => m.name.toLowerCase() === delegate.toLowerCase()
    )!;

const defaultOf = (type: string, value: unknown) =>
    type === 'Json' && typeof value === 'string' ? JSON.parse(value) : value;

function blankRow(delegate: string): Row {
    return Object.fromEntries(
        modelOf(delegate)
            .fields.filter((f) => f.kind !== 'object')
            .map((f) => [
                f.name,
                typeof f.default === 'object'
                    ? null
                    : defaultOf(f.type, f.default ?? null),
            ])
    );
}

const written = (key: string, value: unknown): [string, unknown] => {
    if (JSON_NULLS.has(value)) return [key, null];

    const link = value as {
        connect?: { id: string };
        disconnect?: true;
    } | null;

    if (link?.disconnect) return [`${key}Id`, null];

    if (link?.connect) return [`${key}Id`, link.connect.id];

    return [key, value];
};

/** Keeps rows as the database would: column defaults, JSON columns, `undefined` = not written */
export function rowStore(rulesOf: (campaignId: string) => unknown) {
    const rows = new Map<string, Row>();

    const apply = (row: Row, data: Row): Row =>
        JSON.parse(
            JSON.stringify({
                ...row,
                ...Object.fromEntries(
                    Object.entries(data)
                        .filter(([, value]) => value !== undefined)
                        .map(([key, value]) => written(key, value))
                ),
            })
        );

    const delegate = (name: string) => ({
        create: async ({ data }: { data: Row }) => {
            const id = `${name}-${rows.size}`;

            rows.set(id, apply({ ...blankRow(name), id }, data));

            return rows.get(id);
        },
        update: async ({
            where,
            data,
        }: {
            where: { id: string };
            data: Row;
        }) => {
            rows.set(where.id, apply(rows.get(where.id)!, data));

            return rows.get(where.id);
        },
        findUnique: async ({ where }: { where: { id: string } }) =>
            rows.get(where.id) ?? null,
        findFirst: async ({ where }: { where: { id?: unknown } }) =>
            typeof where.id === 'string' ? (rows.get(where.id) ?? null) : null,
        findMany: async () => [],
        count: async ({ where }: { where: { id?: { in?: string[] } } }) =>
            where.id?.in?.length ?? 0,
    });

    const delegates: Record<string, unknown> = {
        campaign: {
            findUnique: async ({ where }: { where: { id: string } }) => ({
                rules: rulesOf(where.id),
            }),
        },
        $transaction: (run: (tx: unknown) => unknown) => run(client),
    };

    const client: Record<string, unknown> = new Proxy(delegates, {
        get: (all, name: string) => (all[name] ??= delegate(name)),
    });

    return { client, seed: (id: string, row: Row) => rows.set(id, row) };
}
