import type { PrismaClient } from '@prisma/client';

type Row = Record<string, unknown> & { id: string };
type Where = Record<string, unknown>;
type Args = {
    where?: Where;
    data?: Record<string, unknown>;
    create?: Record<string, unknown>;
    update?: Record<string, unknown>;
};

const isPlain = (v: unknown): v is Record<string, unknown> =>
    !!v && typeof v === 'object' && !(v instanceof Date) && !Array.isArray(v);

// a JSON column gives back a copy without `undefined`
const column = (v: unknown): unknown =>
    v === null || typeof v !== 'object' || v instanceof Date
        ? v
        : JSON.parse(JSON.stringify(v));

const holds = (value: unknown, rule: unknown): boolean => {
    if (rule instanceof Date)
        return value instanceof Date && value.getTime() === rule.getTime();

    if (!isPlain(rule)) return value === rule;

    if ('in' in rule) return (rule.in as unknown[]).includes(value);

    if ('not' in rule) return value !== rule.not;

    if ('equals' in rule)
        return (
            String(value).toLowerCase() === String(rule.equals).toLowerCase()
        );

    throw new Error(`rule is not supported: ${JSON.stringify(rule)}`);
};

const matches = (row: Row, where: Where = {}): boolean =>
    Object.entries(where).every(([key, rule]) => {
        if (key === 'OR')
            return (rule as Where[]).some((part) => matches(row, part));

        if (key === 'userId_originKey_requestId')
            return matches(row, rule as Where);

        return holds(row[key], rule);
    });

const TABLES = [
    'aiProposal',
    'aiThread',
    'acquaintance',
    'apiToken',
    'assistantIntent',
    'assistantReceipt',
    'battleScene',
    'campaign',
    'campaignMember',
    'character',
    'compendiumEntry',
    'scenarioPage',
    'scenarioPageVersion',
    'slideDeck',
] as const;

type Table = (typeof TABLES)[number];
type Tables = Record<Table, Row[]>;

/** Tables with equality filters and a rollback; SQL locks are covered by the integration tests. */
export function scenarioDatabase() {
    let tables = Object.fromEntries(
        TABLES.map((name) => [name, []])
    ) as unknown as Tables;

    let clock = 1_000;

    let serial = 0;

    const write = (row: Row, data: Record<string, unknown> = {}) => {
        for (const [key, value] of Object.entries(data)) {
            if (value === undefined) continue;

            row[key] =
                isPlain(value) && 'increment' in value
                    ? Number(row[key]) + Number(value.increment)
                    : column(value);
        }

        row.updatedAt = new Date((clock += 1_000));
    };

    const insert = (name: Table, data: Record<string, unknown> = {}): Row => {
        const row: Row = {
            id: `${name}-${++serial}`,
            createdAt: new Date((clock += 1_000)),
            ...DEFAULTS[name],
        };

        write(row, data);
        tables[name].push(row);

        return row;
    };

    const delegate = (name: Table) => {
        const find = (where?: Where) =>
            tables[name].filter((row) => matches(row, where));

        const one = async ({ where }: Args) =>
            structuredClone(find(where)[0] ?? null);

        const strict = async (args: Args) => {
            const row = await one(args);

            if (!row) throw new Error(`${name}: no row`);

            return row;
        };

        const updateMany = async ({ where, data }: Args) => {
            const rows = find(where);

            rows.forEach((row) => write(row, data));

            return { count: rows.length };
        };

        return {
            findFirst: one,
            findUnique: one,
            findUniqueOrThrow: strict,
            findMany: async ({ where }: Args = {}) =>
                structuredClone(find(where)),
            count: async ({ where }: Args = {}) => find(where).length,
            create: async ({ data }: Args) =>
                structuredClone(insert(name, data)),
            update: async (args: Args) => {
                await strict(args);
                await updateMany(args);

                return strict(args);
            },
            updateMany,
            deleteMany: async () => ({ count: 0 }),
            upsert: async ({ where, create, update }: Args) => {
                const row = find(where)[0] ?? insert(name, create);

                if (update && Object.keys(update).length) write(row, update);

                return structuredClone(row);
            },
        };
    };

    const executed: unknown[][] = [];

    const db = {
        ...(Object.fromEntries(
            TABLES.map((name) => [name, delegate(name)])
        ) as Record<Table, ReturnType<typeof delegate>>),
        $queryRaw: async () => [{ id: 'locked' }],
        $executeRaw: async (_sql: unknown, ...values: unknown[]) =>
            executed.push(values),
        $transaction: async <T>(run: (tx: unknown) => Promise<T>) => {
            const before = structuredClone(tables);

            try {
                return await run(db);
            } catch (error) {
                tables = before;
                throw error;
            }
        },
    };

    return {
        db: db as unknown as PrismaClient,
        insert,
        /** Values of the raw writes, in order. */
        executed,
        rows: (name: Table) => tables[name],
        row: (name: Table, id: string) => {
            const row = tables[name].find((r) => r.id === id);

            if (!row) throw new Error(`${name}: ${id} is missing`);

            return row;
        },
    };
}

const DEFAULTS: Partial<Record<Table, Record<string, unknown>>> = {
    aiProposal: { status: 'pending', appliedVersion: null, threadId: null },
    assistantIntent: {
        status: 'pending',
        redactedAt: null,
        legacyProposalId: null,
        originThreadId: null,
        originTokenId: null,
        threadId: null,
        tokenId: null,
    },
    scenarioPage: {
        kind: 'scene',
        arc: null,
        subtitle: null,
        status: 'draft',
        sortOrder: 0,
        characterId: null,
        version: 3,
    },
};
