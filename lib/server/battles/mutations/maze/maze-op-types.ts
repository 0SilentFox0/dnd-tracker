import type { MazeGrid } from '@/lib/utils/battle/modes/maze';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import type { MazeActionData } from '@/types/api';
import type { BattleMapConfig, MazeConfig } from '@/types/battle-grid';

export interface MazeEnv {
    map: BattleMapConfig;
    grid: MazeGrid;
}

export type OpHandler<K extends MazeActionData['op']> = (
    ctx: BattleMutationContext,
    env: MazeEnv,
    body: Extract<MazeActionData, { op: K }>
) => MutationResult;

// frequent DM brush edits: no event and no snapshot (a rollback to the previous action reverts them too)
export function edited(
    ctx: BattleMutationContext,
    map: BattleMapConfig,
    maze: MazeConfig
): MutationResult {
    return {
        participants: ctx.participants,
        pending: ctx.pending,
        scene: { map: { ...map, maze } },
        events: [],
    };
}
