import { Prisma } from '@prisma/client';

import { BATTLE_SNAPSHOTS_KEPT_AFTER_COMPLETE } from '@/lib/constants/battle';
import type { SnapshotState } from '@/lib/utils/battle/store/snapshot-state';
import type { TerrainCell } from '@/types/battle-grid';

type RawTx = Pick<Prisma.TransactionClient, '$executeRaw'>;

/** Adds the row and drops the ones past the rollback depth in one statement: the DELETE does not see the row being added, hence one less to keep. */
export const writeSnapshot = (
    tx: RawTx,
    battleId: string,
    seq: number,
    state: SnapshotState
) => tx.$executeRaw`
    WITH pruned AS (
      DELETE FROM battle_snapshots
      WHERE "battleId" = ${battleId} AND seq < (
        SELECT seq FROM battle_snapshots WHERE "battleId" = ${battleId}
        ORDER BY seq DESC OFFSET ${BATTLE_SNAPSHOTS_KEPT_AFTER_COMPLETE - 2} LIMIT 1
      )
    )
    INSERT INTO battle_snapshots ("battleId", seq, state)
    VALUES (${battleId}, ${seq}, ${JSON.stringify(state)}::jsonb)`;

/** A repaint without a log line has no row of its own, so the newest row remembers the terrain from before it. */
export const keepTerrainInLastSnapshot = (
    tx: RawTx,
    battleId: string,
    terrain: Record<string, TerrainCell> | null
) => tx.$executeRaw`
    UPDATE battle_snapshots
    SET state = jsonb_set(state, '{scene,terrain}', ${JSON.stringify(terrain)}::jsonb)
    WHERE "battleId" = ${battleId}
      AND seq = (SELECT max(seq) FROM battle_snapshots WHERE "battleId" = ${battleId})
      AND state #> '{scene,terrain}' IS NULL`;
