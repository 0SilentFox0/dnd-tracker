import { type AssistantIntent, Prisma } from '@prisma/client';

import { authorizeAssistant } from './authorize';
import type { ExecutorDeps } from './executor-deps';

import 'server-only';
import { isTokenActive } from '@/lib/ai/mcp/api-tokens';
import { isApiTokenScope } from '@/lib/constants/platform/ai';
import { forbidden } from '@/lib/server/assistant/errors';
import type {
    AssistantCaller,
    AssistantWriteAction,
} from '@/lib/server/assistant/types';

export type Tx = Prisma.TransactionClient;

export type WriteAction = ReturnType<ExecutorDeps['catalog']['getAction']> &
    AssistantWriteAction;

export async function authorizeExecution(
    tx: Tx,
    caller: AssistantCaller,
    row: AssistantIntent,
    action: WriteAction
) {
    await tx.$queryRaw`SELECT id FROM campaign_members WHERE "campaignId" = ${row.campaignId} AND "userId" = ${caller.actor.userId} FOR SHARE`;
    await authorizeAssistant(caller, action.need, 'execute', tx);

    if (!row.originTokenId) return;

    await tx.$queryRaw`SELECT id FROM api_tokens WHERE id = ${row.originTokenId} FOR SHARE`;

    const original = await tx.apiToken.findUnique({
        where: { id: row.originTokenId },
        select: {
            id: true,
            scopes: true,
            campaignId: true,
            userId: true,
            revokedAt: true,
            expiresAt: true,
        },
    });

    if (
        !original ||
        !isTokenActive(original) ||
        original.userId !== row.userId ||
        original.campaignId !== row.campaignId
    )
        throw forbidden();

    await authorizeAssistant(
        {
            actor: {
                ...caller.actor,
                via: 'token',
                scopes: original.scopes.filter(isApiTokenScope),
            },
            channel: 'mcp',
            tokenId: row.originTokenId,
            threadId: null,
            locale: caller.locale,
        },
        action.need,
        'prepare',
        tx
    );
}
