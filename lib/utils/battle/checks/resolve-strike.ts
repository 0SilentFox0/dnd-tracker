import { withoutEntry } from './queue';
import { refundStrike } from './strike-refund';

import { findParticipant } from '@/lib/utils/abilities/engine/core/participants';
import type { AbilityRunContext } from '@/lib/utils/abilities/engine/core/types';
import {
    counterStrike,
    type CounterStrikeInput,
} from '@/lib/utils/battle/attack/counter-strike';
import type { EnteredStrike } from '@/lib/utils/battle/attack/server-attack';
import { namedStrike } from '@/lib/utils/battle/log/mechanic-lines';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle/actions';
import type { PendingStrike } from '@/types/battle/checks';

export interface StrikeResolution {
    participants: BattleParticipant[];
    actions: BattleAction[];
    sceneState?: SystemSlot;
}

export type StrikeRunContext = Pick<
    AbilityRunContext,
    'round' | 'rng' | 'rules' | 'map'
> &
    Pick<CounterStrikeInput, 'battleId' | 'sceneState'>;

/** Closes the entry and strikes; a strike that cannot happen any more gives its costs back */
export function resolveStrike(
    ps: BattleParticipant[],
    strike: PendingStrike,
    entered: EnteredStrike | undefined,
    ctx: StrikeRunContext
): StrikeResolution {
    const rest = withoutEntry(ps, strike.ownerId, strike.id);

    const answer = counterStrike({
        ...ctx,
        participants: rest,
        attackerId: strike.targetId,
        defenderId: strike.ownerId,
        attack: { type: strike.attackKind },
        entered,
    });

    return answer
        ? {
              participants: answer.participants,
              actions: [
                  namedStrike(answer.battleAction, 'struckBy', {
                      rules: ctx.rules,
                      owner: findParticipant(ps, strike.ownerId),
                      ability: strike.ability,
                  }),
              ],
              sceneState: answer.sceneState,
          }
        : {
              participants: refundStrike(rest, strike, ctx.rules),
              actions: [],
              sceneState: ctx.sceneState,
          };
}
