import { Prisma } from '@prisma/client';
import { act } from '@testing-library/react';

export type Row = Record<string, unknown>;

export interface StoredForm {
    name: string;
    /** `route METHOD` of app/api this form saves through; read by the completeness check */
    endpoints: string[];
    /** Stored rows: a rich one, and old or partial ones */
    rows: Record<string, Row>;
    /** Opens the form over the row and saves it: the bodies it sent */
    save(row: Row, edit?: boolean): Promise<unknown[]>;
    /** The row after the server took the body */
    store(row: Row, body: unknown): Promise<Row> | Row;
    /** What a reader of the row sees; the row itself when absent */
    view?: (row: Row) => unknown;
    /** What the row means where it holds a value no release can write back */
    readAs?: (row: Row) => Row;
    /** What `save(row, true)` changes */
    edit: (row: Row) => Row;
}

/** The same value for a reader: an empty column is an empty column */
export const settled = (value: unknown): unknown => {
    if (value instanceof Date) return value.toISOString();

    if (Array.isArray(value)) return value.map(settled);

    if (!value || typeof value !== 'object') return value;

    // an asymmetric matcher of vitest stays itself
    if ('asymmetricMatch' in value) return value;

    return Object.fromEntries(
        Object.entries(value)
            .map(([key, v]) => [key, settled(v)] as const)
            .filter(([, v]) => !isEmpty(v))
    );
};

const isEmpty = (value: unknown) =>
    value === undefined ||
    (value !== null &&
        typeof value === 'object' &&
        Object.keys(value).length === 0);

const written = (key: string, value: unknown): [string, unknown] => {
    if (value === Prisma.DbNull || value === Prisma.JsonNull)
        return [key, null];

    const link = value as { connect?: { id: string }; disconnect?: true };

    if (link?.disconnect) return [`${key}Id`, null];

    if (link?.connect) return [`${key}Id`, link.connect.id];

    return [key, value];
};

/** A column write as the database keeps it: `undefined` is not written */
export const writeRow = (row: Row, data: Row): Row => ({
    ...row,
    ...Object.fromEntries(
        Object.entries(data)
            .filter(([, v]) => v !== undefined)
            .map(([k, v]) => written(k, v))
    ),
});

/** The one row the server of the case reads and writes, whatever the model */
export const db = { row: {} as Row };

const update = async ({ data }: { data: Row }) => {
    db.row = writeRow(db.row, data);

    return db.row;
};

const delegate = {
    findUnique: async () => db.row,
    findUniqueOrThrow: async () => db.row,
    findFirst: async () => db.row,
    findMany: async () => [db.row],
    // every id a save names exists in the campaign
    count: async (args?: { where?: { id?: { in?: string[] } } }) =>
        args?.where?.id?.in?.length ?? 0,
    update,
    updateMany: async (args: { data: Row }) => {
        await update(args);

        return { count: 1 };
    },
};

// the history of rules is written beside the row under test, not into it
const history = {
    findFirst: async () => null,
    findMany: async () => [],
    create: async () => undefined,
};

export const fakePrisma: unknown = new Proxy(
    {},
    {
        get: (_, key) => {
            if (key === 'then') return undefined;

            if (key === '$transaction')
                return (run: (tx: unknown) => unknown) => run(fakePrisma);

            if (key === '$executeRaw' || key === '$queryRaw')
                return async () => [];

            return key === 'campaignRulesVersion' ? history : delegate;
        },
    }
);

export const jsonRequest = (body: unknown, method = 'PATCH') =>
    new Request('http://test.local', {
        method,
        body: JSON.stringify(body),
    });

/** Runs a route handler over the row and returns the row it left */
export async function served(
    row: Row,
    handler: () => Promise<Response>
): Promise<Row> {
    db.row = row;

    const res = await handler();

    if (!res.ok) throw new Error(`${res.status}: ${await res.text()}`);

    return db.row;
}

export const run = (step: () => unknown) =>
    act(async () => {
        await step();
    });
