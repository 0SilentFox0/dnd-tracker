import { admitBattleAction } from './admit';
import { prepareBattleAction } from './prepare';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { DEFAULT_LOCALE } from '@/lib/i18n/config';
import { battleActionInput } from '@/lib/server/assistant/actions/battle-actions';
import type {
    ActionExecutionContext,
    ActionResult,
} from '@/lib/server/assistant/types';
import { executeBattleOperation } from '@/lib/server/battles/execute-battle-operation';
import { assertWriteScope } from '@/lib/server/battles/guards';
import { ContentError, parseInput } from '@/lib/server/content/errors';
import { withCampaignRuntimeWrite } from '@/lib/server/content/write';
import { runContentWriteContext } from '@/lib/server/content/write-context';
import type { Actor } from '@/lib/utils/api/actor';
import { requestDigest } from '@/lib/utils/battle/store/stable-json';

export async function runBattleAction(
    actor: Actor,
    operation: string,
    raw: unknown,
    expected: unknown,
    execution?: ActionExecutionContext
): Promise<ActionResult> {
    const value = parseInput(battleActionInput, raw);

    const run = () =>
        withCampaignRuntimeWrite(actor.campaignId, async () => {
            const fresh = await prepareBattleAction(
                {
                    actor,
                    channel: execution?.caller.channel ?? 'chat',
                    threadId: null,
                    tokenId: null,
                    locale: execution?.caller.locale ?? DEFAULT_LOCALE,
                },
                operation,
                value
            );

            if (requestDigest(fresh.preconditions) !== requestDigest(expected))
                throw new ContentError(
                    API_ERRORS.BATTLE_CHANGED_PREVIEW_AGAIN,
                    409
                );

            return executeBattleOperation(
                actor,
                {
                    operation,
                    battleId: value.battleId ?? '',
                    input: value.body,
                    expectedVersion: (
                        fresh.preconditions as { version: number }
                    ).version,
                    serverDice: value.dice === 'server',
                },
                execution
            );
        });

    assertWriteScope(actor, execution);

    if (!execution) await admitBattleAction(actor, operation, value);

    return execution
        ? runContentWriteContext(actor.campaignId, execution.db, run)
        : run();
}
