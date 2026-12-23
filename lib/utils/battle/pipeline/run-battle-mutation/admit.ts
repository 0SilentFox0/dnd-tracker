import type { PipelineDeps, RunBattleMutationOptions } from './types';
import { BattleOperationError } from './types';

import { API_ERRORS } from '@/lib/constants/api-errors';

/** Runs before the campaign lock, so a limited or foreign request costs no transaction; the checks under the lock stay authoritative. */
export async function admitBattleRequest(
    userId: string,
    options: Pick<
        RunBattleMutationOptions<unknown>,
        'params' | 'rateLimitScope'
    >,
    deps: Pick<PipelineDeps, 'rateLimit' | 'memberDenial'>
): Promise<void> {
    const { id: campaignId, battleId } = options.params;

    const [rate, denial] = await Promise.all([
        options.rateLimitScope
            ? deps.rateLimit({
                  userId,
                  scope: options.rateLimitScope,
                  battleId,
              })
            : null,
        deps.memberDenial?.({ battleId, campaignId, userId }),
    ]);

    if (rate && !rate.allowed)
        throw new BattleOperationError(
            429,
            API_ERRORS.TOO_MANY_REQUESTS,
            undefined,
            rate
        );

    if (denial) throw denial;
}
