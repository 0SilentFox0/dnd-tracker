import type { MutationResult, RunBattleMutationOptions } from './types';

import { BattleStatus } from '@/lib/constants/battle';
import type { Rng } from '@/lib/utils/abilities/engine/core/types';
import { evaluatePlan } from '@/lib/utils/battle/plan';
import type { LoadedBattle } from '@/lib/utils/battle/store';

const PLAN_EDIT_OPERATIONS = new Set(['plan-update', 'plan-resolve']);

const isStartOf = (loaded: LoadedBattle, mutated: MutationResult): boolean =>
    loaded.scene.status === BattleStatus.PREPARED &&
    mutated.scene?.status === BattleStatus.ACTIVE;

/** Rollback restores state, reset empties it, and plan edits must not chain triggers. */
const skipsPlan = (
    operation: string | undefined,
    isDryRun: boolean,
    loaded: LoadedBattle,
    mutated: MutationResult
): boolean =>
    isDryRun ||
    (!!operation && PLAN_EDIT_OPERATIONS.has(operation)) ||
    (!!mutated.history && 'cancelFromSeq' in mutated.history) ||
    (!!mutated.history && !isStartOf(loaded, mutated));

export function planPhase(args: {
    loaded: LoadedBattle;
    mutated: MutationResult;
    operation: RunBattleMutationOptions<unknown>['operation'];
    isDryRun: boolean;
    rng: Rng;
}) {
    const { loaded, mutated, operation, isDryRun, rng } = args;

    const planned = skipsPlan(operation, isDryRun, loaded, mutated)
        ? {
              result: mutated,
              plan: undefined,
              effects: {} as { audio?: MutationResult['planAudio'] },
          }
        : evaluatePlan(
              isStartOf(loaded, mutated)
                  ? { participants: [], round: 0, turnIndex: -1 }
                  : {
                        participants: loaded.participants,
                        round: loaded.scene.round,
                        turnIndex: loaded.scene.turnIndex,
                    },
              mutated,
              mutated.scene?.plan !== undefined
                  ? mutated.scene.plan
                  : loaded.meta.plan,
              {
                  round: mutated.scene?.round ?? loaded.scene.round,
                  turnIndex: mutated.scene?.turnIndex ?? loaded.scene.turnIndex,
                  map: loaded.meta.map,
                  rules: loaded.meta.rules,
                  rng,
                  seq: loaded.scene.eventSeq + 1,
                  newId: () => crypto.randomUUID(),
              }
          );

    const withPlan: MutationResult = planned.plan
        ? {
              ...planned.result,
              scene: { ...planned.result.scene, plan: planned.plan },
          }
        : planned.result;

    return { withPlan, audio: planned.effects.audio };
}
