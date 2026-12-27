// The only reads a battle makes here are spells; every other table answers empty
export type Row = Record<string, unknown> & { id: string };

export const spellStore = new Map<string, Row>();

type Where = Record<string, unknown>;

function matches(row: Row, where: Where): boolean {
    return Object.entries(where).every(([key, want]) => {
        if (key === 'OR') return (want as Where[]).some((w) => matches(row, w));

        if (key === 'spellEffects') {
            const [asked] = (want as { array_contains: Where[] })
                .array_contains;

            return ((row.spellEffects as Where[] | null) ?? []).some(
                (effect) => effect.kind === asked.kind
            );
        }

        if (key === 'campaignId') return true;

        const list = (want as { in?: unknown[] } | null)?.in;

        return list ? list.includes(row[key]) : row[key] === want;
    });
}

const table = (name: string) =>
    new Proxy(
        {},
        {
            get: (_, method) => async (args?: { where?: Where }) => {
                const rows =
                    name === 'spell'
                        ? [...spellStore.values()].filter((row) =>
                              matches(row, args?.where ?? {})
                          )
                        : [];

                if (method === 'findMany') return rows;

                if (method === 'count') return rows.length;

                return rows[0] ?? null;
            },
        }
    );

export const prisma = new Proxy(
    {},
    { get: (_, name) => table(String(name)) }
);
