import type { Prisma, PrismaClient } from '@prisma/client';

import type { EffectHandlers } from './effects';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { executionModeSchema } from '@/lib/schemas/ai/assistant';
import type { createActionCatalog } from '@/lib/server/assistant/catalog';
import type {
    AssistantCaller,
    ExecutionMode,
} from '@/lib/server/assistant/types';
import { ContentError, parseInput } from '@/lib/server/content/errors';

export type ExecutorDeps = {
    db: PrismaClient;
    catalog: ReturnType<typeof createActionCatalog>;
    now: () => Date;
    effects: EffectHandlers;
    /** Tells the owner's open review that an intent was stored */
    announce?: (userId: string, campaignId: string) => Promise<void>;
};

export async function executionModeFor(
    caller: AssistantCaller,
    client: Pick<Prisma.TransactionClient, 'apiToken' | 'aiThread'>
): Promise<ExecutionMode> {
    if (caller.actor.via === 'token') {
        const row = await client.apiToken.findUnique({
            where: { id: caller.tokenId ?? '' },
            select: { executionMode: true },
        });

        if (!row)
            throw new ContentError(API_ERRORS.ASSISTANT_ACTION_FORBIDDEN, 403);

        return parseInput(executionModeSchema, row.executionMode);
    }

    if (!caller.threadId) return 'review';

    const row = await client.aiThread.findFirst({
        where: {
            id: caller.threadId,
            campaignId: caller.actor.campaignId,
            userId: caller.actor.userId,
        },
        select: { executionMode: true },
    });

    if (!row)
        throw new ContentError(API_ERRORS.ASSISTANT_ACTION_FORBIDDEN, 403);

    return parseInput(executionModeSchema, row.executionMode);
}
