import type { z } from 'zod';

import { finishMove } from './finish-move';
import { settleWalk } from './settle-walk';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { moveSchema } from '@/lib/schemas/battle/battles';
import {
    isActive,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import { actionsOf } from '@/lib/utils/battle/actions/access';
import { moveWithReactions } from '@/lib/utils/battle/actions/dispatch';
import {
    payWalk,
    reachableMovement,
} from '@/lib/utils/battle/economy/move';
import {
    canStand,
    cellKey,
    directionalMoveBlock,
    hazardOnMove,
    type MoveBlock,
    pathFrom,
    searchPaths,
} from '@/lib/utils/battle/grid';
import { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
import { isOffMap, offMapOf } from '@/lib/utils/battle/participant/presence/off-map';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { BattleRuleError } from '@/lib/utils/battle/store';
import { REJECT } from '@/lib/utils/battle/store/reject';
import { assertCanAct } from '@/lib/utils/battle/turn';
import { rngOf } from '@/lib/utils/common/rng';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';

export type MoveBody = z.infer<typeof moveSchema>;

const MOVE_BLOCK_ERRORS: Record<MoveBlock, string> = {
    frightened: API_ERRORS.BATTLE_FRIGHTENED_NO_APPROACH,
    forcedApproach: API_ERRORS.BATTLE_FORCED_APPROACH,
    forcedFlee: API_ERRORS.BATTLE_FORCED_FLEE,
};

function at(p: BattleParticipant, position: GridPoint, movementUsed?: number) {
    return {
        ...p,
        battleData: {
            ...p.battleData,
            position,
            ...(movementUsed !== undefined && { movementUsed }),
        },
    };
}

/** The moved one with the moves it walked paid for */
function billed(
    participants: BattleParticipant[],
    mover: BattleParticipant,
    moved: BattleParticipant,
    rules: BattleMutationContext['meta']['rules']
) {
    const paid = payWalk(mover, moved, rules);

    return {
        participants: replaceParticipant(participants, paid),
        moved: paid,
    };
}

export function placeMove(
    ctx: BattleMutationContext,
    data: MoveBody,
    map: BattleMapConfig,
    participants: BattleParticipant[],
    mover: BattleParticipant
): MutationResult {
    const actions = actionsOf(ctx.meta.rules);

    if (!canStand(map, participants, mover, data.to))
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.BATTLE_CELL_BLOCKED
        );

    const moved = at(mover, data.to, mover.battleData.movementUsed);

    const placed = replaceParticipant(participants, moved);

    const released = actions.releaseInvalidGrapples(placed, map);

    return finishMove(ctx, {
        participants: released.participants,
        moved,
        hazard: null,
        messages: released.messages,
        events: [],
        from: mover.battleData.position,
    });
}

export function walkMove(
    ctx: BattleMutationContext,
    data: MoveBody,
    map: BattleMapConfig,
    participants: BattleParticipant[],
    mover: BattleParticipant
): MutationResult {
    const { rules } = ctx.meta;

    const actions = actionsOf(rules);

    assertCanAct(ctx, mover.basicInfo.id);

    if (isOffMap(mover) && offMapOf(mover)?.mode !== 'ethereal')
        throw new BattleRuleError('action_rejected', REJECT.moverOffMap);

    const budget = reachableMovement(mover, rules);

    const search = searchPaths(map, participants, mover, budget, { rules });

    const cost = search.cost.get(cellKey(data.to));

    if (cost === undefined)
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.BATTLE_UNREACHABLE
        );

    const block = directionalMoveBlock(
        map,
        participants,
        mover,
        data.to,
        cellFeetOf(rules)
    );

    if (block)
        throw new BattleRuleError('action_rejected', MOVE_BLOCK_ERRORS[block]);

    if (!actions.enabled(rules)) {
        const moved = at(
            mover,
            data.to,
            (mover.battleData.movementUsed ?? 0) + cost
        );

        const path = pathFrom(search, mover, data.to) ?? [];

        const settled = settleWalk({
            ctx,
            map,
            participants,
            mover,
            moved,
            path,
            cost,
        });

        const { landed } = settled;

        const reached =
            cellKey(landed.battleData.position ?? data.to) === cellKey(data.to);

        const hazard =
            reached && isActive(landed)
                ? hazardOnMove(map, participants, mover, data.to, cost, rules)
                : null;

        return finishMove(ctx, {
            ...billed(settled.participants, mover, landed, rules),
            hazard,
            messages: settled.messages,
            events: [],
            from: mover.battleData.position,
            trail: { from: mover.battleData.position, path: reached ? path : [] },
        });
    }

    const out = moveWithReactions({
        map,
        participants,
        mover,
        to: data.to,
        path: pathFrom(search, mover, data.to),
        budget,
        cost,
        round: ctx.scene.round,
        battleId: ctx.scene.id,
        rules,
        rng: rngOf(ctx),
        sceneState: ctx.scene.sceneState,
    });

    const { destination, spent } = out;

    const hazard = isActive(out.moved)
        ? hazardOnMove(map, participants, mover, destination, spent, rules)
        : null;

    const full = pathFrom(search, mover, data.to) ?? [];

    const stopAt = full.findIndex(
        (c) => cellKey(c) === cellKey(destination)
    );

    return finishMove(ctx, {
        ...billed(out.participants, mover, out.moved, rules),
        hazard,
        messages: out.messages,
        events: out.events,
        sceneState: out.sceneState,
        from: mover.battleData.position,
        trail: {
            from: mover.battleData.position,
            path: stopAt >= 0 ? full.slice(0, stopAt + 1) : full,
        },
    });
}
