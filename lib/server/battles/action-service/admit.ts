import { battleActionInput } from '@/lib/server/assistant/actions/battle-actions';
import { throwAsContentError } from '@/lib/server/battles/execute-battle-operation';
import { battleOperationScope } from '@/lib/server/battles/operations';
import { defaultPipelineDeps } from '@/lib/server/battles/pipeline-deps';
import { recordRateLimitScope } from '@/lib/server/battles/record-operation';
import { parseInput } from '@/lib/server/content/errors';
import type { Actor } from '@/lib/utils/api/actor';
import { admitBattleRequest } from '@/lib/utils/battle/pipeline/run-battle-mutation';

/** Rate limit of an assistant request, before the executor opens its transaction; `authorizeAssistant` has just read the live membership. */
export async function admitBattleAction(
    actor: Actor,
    operation: string,
    raw: unknown
): Promise<void> {
    const { battleId } = parseInput(battleActionInput, raw);

    const rateLimitScope =
        recordRateLimitScope(operation) ?? battleOperationScope(operation);

    if (!battleId || !rateLimitScope) return;

    await admitBattleRequest(
        actor.userId,
        { params: { id: actor.campaignId, battleId }, rateLimitScope },
        { rateLimit: defaultPipelineDeps.rateLimit }
    ).catch(throwAsContentError);
}
