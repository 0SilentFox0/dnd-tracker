import { describe, expect, it } from 'vitest';

import legacyRows from '@/lib/utils/battle/store/__tests__/fixtures/e2-legacy/homm5-participants.json';
import type {
    ExtSnapshot,
    ExtSnapshotRow,
} from '@/scripts/db/lib/backfill-ext-common';
import { revertExtSnapshot } from '@/scripts/db/lib/backfill-ext-db';
import {
    applyParticipantColumns,
    BATTLE_STATE_STORE,
} from '@/scripts/db/lib/battle-state/backfill-participant-columns-db';
import {
    type ColumnsRow,
    planParticipantColumns,
} from '@/scripts/db/lib/battle-state/backfill-participant-columns-plan';
import type { RawDb } from '@/scripts/db/lib/raw-db';

const row = (id: string, morale: number, state: unknown): ColumnsRow => ({
    id,
    columns: { morale },
    stateText: JSON.stringify(state),
});

const d20 = (data: object) => ({ system: { key: 'd20', data } });

const planned = (rows: ColumnsRow[]) =>
    Object.fromEntries(
        planParticipantColumns(rows).changes.map((c) => [c.id, JSON.parse(c.after)])
    );

const as = <T>(rows: unknown): T => rows as T;

/** `battle_participants` in memory: the three statements of the backfill */
function fakeDb(rows: ColumnsRow[]) {
    const table = new Map(rows.map((r) => [r.id, { ...r }]));

    const db: RawDb = {
        async $queryRaw<T>(query: { sql: string; values: unknown[] }) {
            const { sql, values } = query;

            if (sql.startsWith('SELECT id, state::text'))
                return as<T>(
                    [...table.values()]
                        .filter((r) => (values[0] as string[]).includes(r.id))
                        .map((r) => ({ id: r.id, text: r.stateText }))
                );

            const [next, id, before, columns] = values as [
                string,
                string,
                string,
                string | undefined,
            ];

            const stored = table.get(id);

            if (
                !stored ||
                stored.stateText !== before ||
                (columns !== undefined &&
                    JSON.stringify(stored.columns) !== columns)
            )
                return as<T>([]);

            stored.stateText = next;

            return as<T>([{ text: next }]);
        },
        $transaction: (fn) => fn(db),
    };

    return { db, table };
}

const snapshotOf = (rows: ExtSnapshotRow[]): ExtSnapshot => ({
    version: 1,
    kind: 'battle-morale-ext',
    createdAt: '',
    host: 'h',
    database: 'd',
    rows,
});

describe('planParticipantColumns', () => {
    it('creates the slot of a row without one', () => {
        expect(planned([row('a', 1, { facing: 's' })])).toEqual({
            a: { facing: 's', ...d20({ ext: { morale: { value: 1 } } }) },
        });
    });

    it('adds the value next to the cap and to other entries, and the column wins over a different value', () => {
        expect(
            planned([
                row(
                    'a',
                    -2,
                    d20({
                        temp: 1,
                        ext: { morale: { cap: 3 }, retaliation: { used: 1 } },
                    })
                ),
                row('b', 0, d20({ ext: { morale: { cap: 3, value: 2 } } })),
            ])
        ).toEqual({
            a: d20({
                temp: 1,
                ext: {
                    morale: { cap: 3, value: -2 },
                    retaliation: { used: 1 },
                },
            }),
            b: d20({ ext: { morale: { cap: 3, value: 0 } } }),
        });
    });

    it('leaves equal rows, a slot of another base and a zero without an entry', () => {
        const { changes, unchanged } = planParticipantColumns([
            row('a', 1, d20({ ext: { morale: { cap: 3, value: 1 } } })),
            row('b', 1, { system: { key: 'wfrp', data: { sin: 1 } } }),
            row('c', 0, {}),
        ]);

        expect(changes).toEqual([]);
        expect(unchanged).toBe(3);
    });

    it('takes the rows stored before the slot existed', () => {
        const after = planned(
            legacyRows.map((r) => row(r.columns.id, r.columns.morale, r.state))
        );

        for (const { columns, state } of legacyRows.filter(
            (r) => r.columns.morale !== 0
        ))
            expect(after[columns.id]).toEqual({
                ...state,
                ...d20({ ext: { morale: { value: columns.morale } } }),
            });
    });
});

describe('apply and revert', () => {
    const rows = () => [
        row('a', 1, { facing: 's' }),
        row('b', 2, d20({ ext: { morale: { cap: 3, value: 1 } } })),
    ];

    it('a second run has nothing to do, and the revert restores every byte', async () => {
        const { db, table } = fakeDb(rows());

        let saved: ExtSnapshotRow[] = [];

        const result = await applyParticipantColumns(
            db,
            planParticipantColumns(rows()).changes,
            (next) => (saved = next)
        );

        expect(result).toEqual({ written: 2, skipped: [] });
        expect(planParticipantColumns([...table.values()]).changes).toEqual([]);

        await revertExtSnapshot(
            db,
            snapshotOf(saved),
            false,
            BATTLE_STATE_STORE
        );

        expect([...table.values()]).toEqual(rows());
    });

    it('a row a battle wrote meanwhile is skipped and stays out of the snapshot', async () => {
        const { db, table } = fakeDb(rows());

        const { changes } = planParticipantColumns(rows());

        table.get('a')!.columns = { morale: 3 };

        let saved: ExtSnapshotRow[] = [];

        const result = await applyParticipantColumns(
            db,
            changes,
            (next) => (saved = next)
        );

        expect(result).toEqual({ written: 1, skipped: ['a'] });
        expect(saved.map((r) => r.id)).toEqual(['b']);
        expect(table.get('a')!.stateText).toBe(rows()[0].stateText);
    });

    it('refuses to revert a row that changed after the backfill', async () => {
        const { db, table } = fakeDb(rows());

        let saved: ExtSnapshotRow[] = [];

        await applyParticipantColumns(
            db,
            planParticipantColumns(rows()).changes,
            (next) => (saved = next)
        );
        table.get('b')!.stateText = '{"facing":"n"}';

        await expect(
            revertExtSnapshot(db, snapshotOf(saved), false, BATTLE_STATE_STORE)
        ).rejects.toThrow('changed after apply');
    });
});
