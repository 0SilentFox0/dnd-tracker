import { isActive } from '@/lib/utils/abilities/engine/core/participants';
import { seesFrightSource } from '@/lib/utils/battle/conditions/frightened';
import { conditionSourceIds } from '@/lib/utils/battle/conditions/query';
import {
    footprint,
    footprintDistance,
    gridOf,
} from '@/lib/utils/battle/grid/geometry';
import {
    cellsOf,
    footprintSizeOf,
    isOnMap,
} from '@/lib/utils/battle/grid/occupancy';
import { sightEnvOf } from '@/lib/utils/battle/vision/light-sources';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';

export type MoveBlock = 'frightened' | 'forcedApproach' | 'forcedFlee';

export function directionalMoveBlock(
    map: BattleMapConfig | null | undefined,
    participants: BattleParticipant[],
    mover: BattleParticipant,
    to: GridPoint,
    cellFeet: number
): MoveBlock | null {
    if (!map) return null;

    const grid = gridOf(map);

    const destination = footprint(to, footprintSizeOf(mover, grid), grid);

    const sources = conditionSourceIds(mover, 'frightened', participants);

    const sight = sources.length
        ? sightEnvOf(map, participants, cellFeet)
        : undefined;

    if (
        sight &&
        participants.some(
            (p) =>
                sources.includes(p.basicInfo.id) &&
                isActive(p) &&
                isOnMap(p) &&
                seesFrightSource(map, mover, p, participants, sight) &&
                footprintDistance(destination, cellsOf(p, grid), grid) <
                    footprintDistance(
                        cellsOf(mover, grid),
                        cellsOf(p, grid),
                        grid
                    )
        )
    )
        return 'frightened';

    const forced = mover.battleData.forcedAction;

    if (
        !forced?.sourceId ||
        (forced.action !== 'approach' && forced.action !== 'flee')
    )
        return null;

    const source = participants.find((p) => p.basicInfo.id === forced.sourceId);

    if (!source || !isActive(source) || !isOnMap(source)) return null;

    const sourceCells = cellsOf(source, grid);

    const after = footprintDistance(destination, sourceCells, grid);

    const before = footprintDistance(cellsOf(mover, grid), sourceCells, grid);

    if (forced.action === 'approach' && after > before) return 'forcedApproach';

    if (forced.action === 'flee' && after < before) return 'forcedFlee';

    return null;
}

export const frightenedBlocksMove = (
    map: BattleMapConfig | null | undefined,
    participants: BattleParticipant[],
    mover: BattleParticipant,
    to: GridPoint,
    cellFeet: number
): boolean =>
    directionalMoveBlock(map, participants, mover, to, cellFeet) ===
    'frightened';
