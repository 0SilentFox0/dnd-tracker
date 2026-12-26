import { Prisma } from '@prisma/client';

import {
    extRowKey,
    type ExtSnapshotRow,
} from '@/scripts/db/lib/backfill-ext-common';
import {
    EXT_BATCH_SIZE,
    EXT_TX_OPTIONS,
    type ExtTextStore,
} from '@/scripts/db/lib/backfill-ext-db';
import type {
    ColumnsChange,
    ColumnsRow,
} from '@/scripts/db/lib/battle-state/backfill-participant-columns-plan';
import { MODULE_COLUMNS_SQL } from '@/scripts/db/lib/battle-state/db';
import type { RawDb, RawTx } from '@/scripts/db/lib/raw-db';

const TABLE = 'battle_participants';

export const loadParticipantColumns = (db: RawDb): Promise<ColumnsRow[]> =>
    db.$queryRaw<ColumnsRow[]>(
        Prisma.sql`SELECT id, ${MODULE_COLUMNS_SQL} AS columns, state::text AS "stateText" FROM battle_participants ORDER BY id`
    );

async function writeState(
    tx: RawTx,
    id: string,
    next: string,
    guard: Prisma.Sql
): Promise<string | undefined> {
    const [updated] = await tx.$queryRaw<{ text: string }[]>(
        Prisma.sql`UPDATE battle_participants SET state = ${next}::jsonb WHERE id = ${id} AND ${guard} RETURNING state::text AS text`
    );

    return updated?.text;
}

export const BATTLE_STATE_STORE: ExtTextStore = {
    async current(db, rows) {
        const ids = rows.map((r) => r.id);

        const found = await db.$queryRaw<{ id: string; text: string }[]>(
            Prisma.sql`SELECT id, state::text AS text FROM battle_participants WHERE id = ANY(${ids}::text[])`
        );

        return new Map(
            found.map((r) => [extRowKey({ table: TABLE, id: r.id }), r.text])
        );
    },
    write: (tx, row, next, expected) =>
        writeState(tx, row.id, next, Prisma.sql`state::text = ${expected}`),
};

const plannedRow = (c: ColumnsChange): ExtSnapshotRow => ({
    table: TABLE,
    id: c.id,
    before: c.before,
    after: c.after,
});

/** A row a running battle wrote meanwhile is skipped, not an error: the next run picks it up. `save` gets what a revert may have to restore, before each batch commits and after it. */
export async function applyParticipantColumns(
    db: RawDb,
    changes: readonly ColumnsChange[],
    save: (rows: ExtSnapshotRow[]) => void
): Promise<{ written: number; skipped: string[] }> {
    const done: ExtSnapshotRow[] = [];

    const skipped: string[] = [];

    for (let i = 0; i < changes.length; i += EXT_BATCH_SIZE) {
        const batch = changes.slice(i, i + EXT_BATCH_SIZE);

        save([...done, ...batch.map(plannedRow)]);

        const out = await db.$transaction(async (tx) => {
            const texts = new Map<string, string>();

            for (const c of batch) {
                const text = await writeState(
                    tx,
                    c.id,
                    c.after,
                    Prisma.sql`state::text = ${c.before} AND ${MODULE_COLUMNS_SQL} = ${JSON.stringify(c.columns)}::jsonb`
                );

                if (text !== undefined) texts.set(c.id, text);
            }

            return texts;
        }, EXT_TX_OPTIONS);

        for (const c of batch) {
            const after = out.get(c.id);

            if (after === undefined) skipped.push(c.id);
            else done.push({ ...plannedRow(c), after });
        }

        save([...done]);
    }

    return { written: done.length, skipped };
}
