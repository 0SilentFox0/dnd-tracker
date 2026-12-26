import { battleActionInput } from '@/lib/server/assistant/actions/battle-actions';
import { throwAsContentError } from '@/lib/server/battles/execute-battle-operation';
import { battleOperationScope } from '@/lib/server/battles/operations/operations';
import {
    admitBattleScope,
    recordRateLimitScope,
} from '@/lib/server/battles/record/operation';
import { parseInput } from '@/lib/server/content/errors';
import type { Actor } from '@/lib/utils/api/access/actor';

/** Rate limit of an assistant request, before the executor opens its transaction; `authorizeAssistant` has just read the live membership. */
export async function admitBattleAction(
    actor: Actor,
    operation: string,
    raw: unknown
): Promise<void> {
    const { battleId } = parseInput(battleActionInput, raw);

    await admitBattleScope(
        actor,
        battleId,
        recordRateLimitScope(operation) ?? battleOperationScope(operation)
    ).catch(throwAsContentError);
}
