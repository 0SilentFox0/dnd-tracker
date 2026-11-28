import type {
    MutationResult,
    PipelineDeps,
    RunBattleMutationOptions,
} from './types';

import { API_ERRORS } from '@/lib/constants/api-errors';
import type { BattleWrite, LoadedBattle } from '@/lib/utils/battle/store';
import { BattleAccessError } from '@/lib/utils/battle/store';
import type { BattleAudioCommand } from '@/types/audio';

/** Access recheck right before the write, then the save and its post-commit side effects. */
export async function persistPhase(args: {
    userId: string;
    loaded: LoadedBattle;
    result: MutationResult;
    mutated: MutationResult;
    planAudio: BattleAudioCommand | undefined;
    params: RunBattleMutationOptions<unknown>['params'];
    deps: PipelineDeps;
    write?: BattleWrite;
}) {
    const { userId, loaded, result, mutated, planAudio, params, deps, write } =
        args;

    const { id: campaignId, battleId } = params;

    const access = deps.recheckAccess
        ? await deps.recheckAccess({ battleId, campaignId, userId })
        : await deps.loadBattle({ battleId, campaignId, userId });

    if (!access?.isMember || access.isDM !== loaded.isDM)
        throw new BattleAccessError(403, API_ERRORS.FORBIDDEN);

    const delta = await deps.saveBattle(loaded, result, write);

    if (planAudio && deps.planAudio)
        void deps
            .planAudio(campaignId, battleId, planAudio)
            .catch((error) =>
                console.error('[battle-plan] audio command failed', error)
            );

    const { afterSave } = mutated;

    if (afterSave) {
        const task = () =>
            afterSave().catch((error) =>
                console.error('[battle] after-save hook failed', error)
            );

        if (deps.afterResponse) deps.afterResponse(task);
        else void task();
    }

    return delta;
}
