import { type FogContext, fogSightOfPlayers } from './participant-visibility';

import { cellKey, gridOf } from '@/lib/utils/battle/grid/geometry';
import { edgeCellsOf } from '@/lib/utils/battle/grid/obstacles/edge-keys';
import type { BattleParticipant } from '@/types/battle';

/** Do the players see every one of the edges? Under the fog of sight they are sent them all, seen or not. */
export function areEdgesKnown(
    ctx: FogContext,
    participants: readonly BattleParticipant[],
    edges: readonly string[]
): boolean {
    const { visible, mode } = fogSightOfPlayers(ctx, participants);

    return (
        !visible ||
        mode !== 'reveal' ||
        edges.every((edge) =>
            edgeCellsOf(gridOf(ctx.map), edge).some((cell) =>
                visible.has(cellKey(cell))
            )
        )
    );
}
