import { findParticipant, replaceParticipant } from '@/lib/utils/abilities/engine/core/participants';
import type { BattleMutationContext } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { barrierCrossingTest } from '@/lib/utils/battle/spell/zone-barrier';
import { runTurnHooks } from '@/lib/utils/battle/turn/hooks';
import { rngOf } from '@/lib/utils/common/rng';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle-grid';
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

    const ended = runTurnHooks(ruleSystemOf(rules).combat.turn?.onMoveEnd ?? [], {
        participants: replaceParticipant(participants, moved),
        round: ctx.scene.round,
        rng: rngOf(ctx),
        rules,
        map,
        mover: moved,
        start: mover.battleData.position ?? null,
        path,
        cost,
    });

    const crossing = barrierCrossingTest({
        map,
        participants: ended.participants,
        mover: moved,
        start: mover.battleData.position ?? null,
        path,
        rules,
        rng: rngOf(ctx),
    });

    return {
        participants: crossing.participants,
        landed: findParticipant(crossing.participants, moved.basicInfo.id) ?? moved,
        messages: [...ended.messages, ...crossing.lines],
    };
}
