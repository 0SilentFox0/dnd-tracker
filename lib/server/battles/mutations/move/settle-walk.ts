import { findParticipant, replaceParticipant } from '@/lib/utils/abilities/engine/core/participants';
import type { BattleMutationContext } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { barrierCrossingTest } from '@/lib/utils/battle/spell/zones/barrier';
import { runTurnHooks } from '@/lib/utils/battle/turn/hooks';
import { rngOf } from '@/lib/utils/common/rng';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

interface SettleWalkInput {
    ctx: BattleMutationContext;
    map: BattleMapConfig;
    participants: BattleParticipant[];
    mover: BattleParticipant;
    moved: BattleParticipant;
    path: GridPoint[];
    cost: number;
}

export function settleWalk(input: SettleWalkInput): {
    participants: BattleParticipant[];
    landed: BattleParticipant;
    messages: LogLine[];
} {
    const { ctx, map, participants, mover, moved, path, cost } = input;

    const { rules } = ctx.meta;

    const start = mover.battleData.position ?? null;

    const crossing = barrierCrossingTest({
        map,
        participants: replaceParticipant(participants, moved),
        mover: moved,
        start,
        path,
        rules,
        rng: rngOf(ctx),
    });

    const stopped = crossing.walked !== undefined;

    const walked = stopped ? path.slice(0, crossing.walked) : path;

    const ended = runTurnHooks(ruleSystemOf(rules).combat.turn?.onMoveEnd ?? [], {
        participants: crossing.participants,
        round: ctx.scene.round,
        rng: rngOf(ctx),
        rules,
        map,
        mover:
            findParticipant(crossing.participants, moved.basicInfo.id) ?? moved,
        start,
        path: walked,
        cost: stopped ? Math.min(cost, walked.length) : cost,
    });

    return {
        participants: ended.participants,
        landed: findParticipant(ended.participants, moved.basicInfo.id) ?? moved,
        messages: [...crossing.lines, ...ended.messages],
    };
}
