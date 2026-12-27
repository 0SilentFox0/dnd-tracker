import { mazeMove } from './maze-move';
import { resolveMover } from './resolve-mover';
import { type MoveBody, placeMove, walkMove } from './walk-move';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { replaceParticipant } from '@/lib/utils/abilities/engine/core/participants';
import { isCorrection } from '@/lib/utils/battle/common/control';
import { checkReturnToStart, placeParticipants } from '@/lib/utils/battle/grid';
import { lineText } from '@/lib/utils/battle/log/lines';
import { activeMapMode, type MapModeKey } from '@/lib/utils/battle/modes';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { BattleRuleError, systemEvent } from '@/lib/utils/battle/store';
import { ruleErrorOf } from '@/lib/utils/battle/store/errors';
import { assertCanAct } from '@/lib/utils/battle/turn';
import { runTurnHooks } from '@/lib/utils/battle/turn/hooks';
import { rngOf } from '@/lib/utils/common/rng';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

type ModeMove = (
    ctx: BattleMutationContext,
    data: MoveBody,
    map: BattleMapConfig
) => MutationResult;

const MODE_MOVES: Partial<Record<MapModeKey, ModeMove>> = { maze: mazeMove };

export function moveMutation(
    ctx: BattleMutationContext,
    data: MoveBody
): MutationResult {
    const map = ctx.meta.map;

    if (!map)
        throw new BattleRuleError('action_rejected', API_ERRORS.BATTLE_NO_MAP);

    const own = MODE_MOVES[activeMapMode(map).key as MapModeKey];

    if (own) return own(ctx, data, map);

    const { participants, mover, ownTurn } = resolveMover(
        ctx,
        data.participantId,
        (ps) => placeParticipants(map, ps)
    );

    if (data.returnToStart)
        return returnToStart(ctx, participants, mover, ownTurn);

    // DM placement (other turn or free): no budget and no path
    if (isCorrection(ctx, ownTurn, data.free))
        return placeMove(ctx, data, map, participants, mover);

    return walkMove(ctx, data, map, participants, mover);
}

function returnToStart(
    ctx: BattleMutationContext,
    participants: BattleParticipant[],
    mover: BattleParticipant,
    ownTurn: boolean
): MutationResult {
    const check = ownTurn
        ? checkReturnToStart(
              ctx.meta.map,
              participants,
              mover,
              ctx.meta.rules
          )
        : { ok: false as const, error: API_ERRORS.BATTLE_RETURN_OWN_TURN };

    if (!check.ok) throw ruleErrorOf('action_rejected', check.error);

    assertCanAct(ctx, mover.basicInfo.id);

    const moved = {
        ...mover,
        battleData: {
            ...mover.battleData,
            position: check.to,
            returnedThisTurn: true,
        },
    };

    const ended = runTurnHooks(
        ruleSystemOf(ctx.meta.rules).combat.turn?.onMoveEnd ?? [],
        {
            participants: replaceParticipant(participants, moved),
            round: ctx.scene.round,
            rng: rngOf(ctx),
            rules: ctx.meta.rules,
            map: ctx.meta.map,
            mover: moved,
            start: mover.battleData.position ?? null,
            path: [],
            cost: 0,
        }
    );

    return {
        participants: ended.participants,
        pending: ctx.pending,
        events: ended.messages.length
            ? [systemEvent(ctx.scene.round, lineText(ended.messages, '; '))]
            : [],
    };
}
