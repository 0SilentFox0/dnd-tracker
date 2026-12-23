import type { Mock } from 'vitest';

import type { SnapshotState } from '@/lib/utils/battle/store/snapshot-state';

const callsOf = (executeRaw: Mock, sql: string) =>
    executeRaw.mock.calls.filter(
        ([strings]) => Array.isArray(strings) && strings.join('?').includes(sql)
    );

export const snapshotWrites = (executeRaw: Mock): SnapshotState[] =>
    callsOf(executeRaw, 'INSERT INTO battle_snapshots').map(
        (call) => JSON.parse(call.at(-1)) as SnapshotState
    );

/** Terrain added to the newest row by a repaint that wrote no row of its own */
export const keptTerrains = (executeRaw: Mock): unknown[] =>
    callsOf(executeRaw, 'UPDATE battle_snapshots').map((call) =>
        JSON.parse(call[1])
    );
