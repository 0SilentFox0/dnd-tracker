import { placeMazeParticipants } from './movement';

import { ParticipantSide } from '@/lib/constants/battle';
import { takesTurn } from '@/lib/utils/abilities/engine/core/participants';
import { inwardFacing } from '@/lib/utils/battle/modes/maze/direction';
import { mazeGridOf } from '@/lib/utils/battle/modes/maze/grid';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

function faceInward(
    map: BattleMapConfig,
    order: BattleParticipant[]
): BattleParticipant[] {
    return order.map((p) => {
        const at = p.battleData.position;

        return at && p.basicInfo.side !== ParticipantSide.ENEMY
            ? {
                  ...p,
                  battleData: {
                      ...p.battleData,
                      facing: inwardFacing(map, at),
                  },
              }
            : p;
    });
}

export function startMaze(
    map: BattleMapConfig,
    order: BattleParticipant[]
): { participants: BattleParticipant[]; turnIndex: number } {
    const grid = map.maze?.placeAll ? mazeGridOf(map) : null;

    const placed = grid
        ? placeMazeParticipants(grid, order, { all: true })
        : order;

    const participants = faceInward(map, placed);

    return {
        participants,
        turnIndex: Math.max(
            0,
            participants.findIndex((p) => takesTurn(p, 1))
        ),
    };
}
