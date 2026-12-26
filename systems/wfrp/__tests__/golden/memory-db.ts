import { CAMPAIGN, PACK } from './grim-pack';

import { isRecord } from '@/lib/utils/common/records/is-record';

type Row = Record<string, unknown>;

type Query = { where?: Row; data?: Row; create?: Row; update?: Row };

const holds = (stored: unknown, { array_contains: wanted }: Row) =>
    Array.isArray(stored) &&
    Array.isArray(wanted) &&
    wanted.every((part: Row) =>
        stored.some((item: Row) =>
            Object.entries(part).every(([key, value]) => item[key] === value)
        )
    );

const matches = (row: Row, where: Row = {}): boolean =>
    Object.entries(where).every(([key, want]) => {
        if (want === undefined) return true;

        if (key === 'OR' && Array.isArray(want))
            return want.some((part: Row) => matches(row, part));

        if (!isRecord(want)) return row[key] === want;

        return Array.isArray(want.in)
            ? want.in.includes(row[key])
            : holds(row[key], want);
    });

function table(rows: Row[], defaults: () => Row = () => ({})) {
    const find = async ({ where }: Query = {}) =>
        rows.find((r) => matches(r, where)) ?? null;

    const create = async ({ data }: Query) => {
        const row = { ...defaults(), ...data };

        rows.push(row);

        return row;
    };

    const update = async ({ where, data }: Query) =>
        Object.assign((await find({ where })) ?? {}, data);

    return {
        rows,
        find,
        findFirst: find,
        findUnique: find,
        findMany: async ({ where }: Query = {}) =>
            rows.filter((r) => matches(r, where)),
        count: async ({ where }: Query = {}) =>
            rows.filter((r) => matches(r, where)).length,
        create,
        createMany: async ({ data }: { data: Row[] }) => {
            rows.push(...data);

            return { count: data.length };
        },
        update,
        upsert: async ({ where, create: data, update: patch }: Query) =>
            (await find({ where }))
                ? update({ where, data: patch })
                : create({ data }),
    };
}

/** Just enough Prisma for the operations: equality, `in`, `OR` and `array_contains`, rows shared by reference */
export function memoryDb() {
    let minted = 0;

    const inventories = table([], () => ({
        equipped: {},
        backpack: [],
        items: [],
        stash: [],
        attuned: [],
        gold: 0,
        silver: 0,
        copper: 0,
    }));

    const characters = table([], () => ({
        id: `hero-${++minted}`,
        resources: {},
        knownSpells: [],
        sheetEffects: [],
        constitution: 10,
    }));

    const db = {
        campaign: table([{ id: CAMPAIGN, locale: 'en', gameMinutes: 0 }]),
        character: {
            ...characters,
            findUnique: async (query: Query) => {
                const row = await characters.find(query);

                return (
                    row && {
                        ...row,
                        inventory: await inventories.find({
                            where: { characterId: row.id },
                        }),
                    }
                );
            },
        },
        characterInventory: inventories,
        characterLog: table([]),
        inventoryLog: table([]),
        battleParticipant: table([]),
        race: table([...PACK.races]),
        career: table([...PACK.careers]),
        feat: table([...PACK.feats]),
        spell: table([...PACK.spells]),
        artifact: table([...PACK.artifacts]),
        $executeRaw: async () => 0,
        $queryRaw: async (_sql: unknown, ids?: { values?: unknown[] }) =>
            characters.rows.filter((r) => ids?.values?.includes(r.id)),
    };

    return {
        ...db,
        $transaction: <T>(run: (tx: typeof db) => Promise<T>) => run(db),
    };
}

export type MemoryDb = ReturnType<typeof memoryDb>;
