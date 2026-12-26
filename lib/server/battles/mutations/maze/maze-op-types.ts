import type { MazeGrid } from '@/lib/utils/battle/modes/maze';
import { mazeOpEvent } from '@/lib/utils/battle/modes/maze/visibility/illusion';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import type { MazeActionData } from '@/types/api';
import type { BattleMapConfig, MazeConfig } from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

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

interface FinishArgs {
    ctx: BattleMutationContext;
    map: BattleMapConfig;
    maze: MazeConfig;
    text: LogLine;
    kind?: 'op' | 'reshuffle';
    extra?: Partial<MutationResult>;
}

export function finish({
    ctx,
    map,
    maze,
    text,
    kind = 'op',
    extra = {},
}: FinishArgs): MutationResult {
    return {
        participants: ctx.participants,
        pending: ctx.pending,
        scene: { map: { ...map, maze } },
        ...extra,
        events: [
            mazeOpEvent(ctx.scene.round, text, kind),
            ...(extra.events ?? []),
        ],
    };
}
