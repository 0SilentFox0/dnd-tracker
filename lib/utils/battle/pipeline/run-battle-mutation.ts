import { settleCheckPause } from './run-battle-mutation/check-pause';
import { emitPhase } from './run-battle-mutation/emit';
import { guardBattleContext, loadAndParse } from './run-battle-mutation/guard';
import { persistPhase } from './run-battle-mutation/persist';
import { planPhase } from './run-battle-mutation/plan';
import { buildScenePreview } from './run-battle-mutation/preview';
import { settlePhase } from './run-battle-mutation/settle';
import type {
    BattleOperationOutcome,
    PipelineDeps,
    RunBattleMutationOptions,
} from './run-battle-mutation/types';
import { guardTurnOrder } from './turn-order-guard';

import type { BattleWrite } from '@/lib/utils/battle/store';
import { rngOf } from '@/lib/utils/common/rng';

export { PUSHER_DELTA_LIMIT_BYTES } from './limits';
export { admitBattleRequest } from './run-battle-mutation/admit';
export {
    assertAccess,
    guardBattleContext,
    withoutVersion,
} from './run-battle-mutation/guard';
export { readScenePreview } from './run-battle-mutation/preview';
export type {
    BattleMutationContext,
    BattleOperationOutcome,
    MutationResult,
    PipelineDeps,
    RunBattleMutationOptions,
} from './run-battle-mutation/types';
export {
    BattleAccess,
    BattleOperationError,
} from './run-battle-mutation/types';

/** Shared guard/load/mutate/plan/settle/persist/emit pipeline. Errors escape the transaction boundary. The caller runs `admitBattleRequest` first, outside the lock. */
export async function runGuardedBattleOperationCore<TBody>(
    userId: string,
    raw: unknown,
    expectedVersion: number | undefined,
    options: RunBattleMutationOptions<TBody>,
    deps: PipelineDeps,
    write?: BattleWrite
): Promise<BattleOperationOutcome> {
    const { loaded, body } = await loadAndParse({ userId, raw, options }, deps);

    const { ctx, awaiting, isDryRun } = guardBattleContext(
        userId,
        loaded,
        body,
        expectedVersion,
        options,
        deps.rng
    );

    const applied = guardTurnOrder(
        loaded.scene,
        loaded.participants,
        await options.mutate(ctx, body),
        options.operation
    );

    const mutated = isDryRun
        ? applied
        : settleCheckPause(loaded, applied, rngOf(ctx));

    const { withPlan, audio } = planPhase({
        loaded,
        mutated,
        operation: options.operation,
        isDryRun,
        rng: rngOf(ctx),
    });

    const result = settlePhase({
        loaded,
        withPlan,
        isDryRun,
        rng: rngOf(ctx),
        skipGrantExpiry: !!mutated.history,
    });

    if (isDryRun) {
        return {
            delta: null,
            version: loaded.scene.version,
            response: result.response,
            ...(options.respond !== 'response' && {
                preview: await buildScenePreview(
                    userId,
                    loaded,
                    result,
                    options,
                    deps
                ),
            }),
        };
    }

    const delta = await persistPhase({
        userId,
        loaded,
        result,
        mutated,
        planAudio: audio ?? mutated.planAudio,
        params: options.params,
        deps,
        write,
    });

    return emitPhase({
        userId,
        loaded,
        result,
        delta,
        awaiting,
        params: options.params,
        deps,
    });
}
