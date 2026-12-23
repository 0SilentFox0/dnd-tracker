import { battleSnapshotsKept } from '@/lib/constants/battle';
import type { BattleScene } from '@/types/api';
import type { BattleAction } from '@/types/battle-actions';

const MAP_UPDATED = 'battleLog.dm.mapUpdated';

const isMapUpdate = (entry: BattleAction) =>
    !!entry.log?.some((line) => typeof line !== 'string' && line.message === MAP_UPDATED);

/** An action stores one state for all its lines, so counting lines (cancelled ones took a place too) never offers a dropped state. */
export function canRollbackEntry(
    battle: Pick<BattleScene, 'status' | 'battleLog' | 'mapRef'>,
    entry: BattleAction
): boolean {
    if (entry.isCancelled) return false;

    const log = battle.battleLog ?? [];

    const newest = Math.max(entry.actionIndex, ...log.map((e) => e.actionIndex));

    if (newest - entry.actionIndex >= battleSnapshotsKept(battle.status))
        return false;

    return !(
        battle.mapRef &&
        log.some((e) => e.actionIndex >= entry.actionIndex && isMapUpdate(e))
    );
}
