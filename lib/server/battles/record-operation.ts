import { assertWriteScope, requireDmMember } from './guards';
import { defaultPipelineDeps } from './pipeline-deps';

import { prisma } from '@/lib/db';
import type { ActionExecutionContext } from '@/lib/server/assistant/types';
import { ContentError } from '@/lib/server/content/errors';
import { withCampaignRuntimeWrite } from '@/lib/server/content/write';
import { runContentWriteContext } from '@/lib/server/content/write-context';
import type { Actor } from '@/lib/utils/api/actor';
import { needFailure } from '@/lib/utils/api/need';
import type { BattleRateLimitScope } from '@/lib/utils/api/rate-limit';
import { admitBattleRequest } from '@/lib/utils/battle/pipeline/run-battle-mutation';

export const recordRateLimitScope = (
    operation: string
): BattleRateLimitScope | undefined =>
    operation === 'audio' ? 'audio' : undefined;

/** Outside the write scope, like `admitBattleRequest` of a pipeline operation. */
export async function admitBattleScope(
    actor: Actor,
    battleId: string | undefined,
    rateLimitScope: BattleRateLimitScope | null | undefined
): Promise<void> {
    if (!battleId || !rateLimitScope) return;

    await admitBattleRequest(
        actor.userId,
        { params: { id: actor.campaignId, battleId }, rateLimitScope },
        { rateLimit: defaultPipelineDeps.rateLimit }
    );
}

export const admitBattleRecord = (
    actor: Actor,
    operation: string,
    battleId: string | undefined
): Promise<void> =>
    admitBattleScope(actor, battleId, recordRateLimitScope(operation));

/** Record commands (create/delete/audio) share T10's transaction and live access boundary.
 * They cannot use saveBattle: creation has no scene, deletion removes it, audio has its own seq.
 */
export async function runGuardedBattleRecordOperation<T>(
    actor: Actor,
    callback: () => Promise<T>,
    execution?: ActionExecutionContext
): Promise<T> {
    const failure = needFailure(actor, {
        access: 'dm',
        scope: 'battles:write',
    });

    if (failure) throw new ContentError(failure, 403);

    assertWriteScope(actor, execution);

    const run = () =>
        withCampaignRuntimeWrite(actor.campaignId, async () => {
            await requireDmMember(prisma, actor);

            return callback();
        });

    return execution
        ? runContentWriteContext(actor.campaignId, execution.db, run)
        : run();
}
