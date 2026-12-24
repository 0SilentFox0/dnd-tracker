import type { Prisma, PrismaClient } from '@prisma/client';

import { revalidateAssistantCaller } from './authorize';
import { createAssistantExecutor } from './execute';
import { intentOwner } from './intent-store';
import type { AssistantCaller } from './types';

import 'server-only';
import { appendMessageInTransaction } from '@/lib/ai/threads';
import { AI_LIMITS } from '@/lib/constants/ai';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { RUN_GRACE_MS } from '@/lib/constants/assistant';
import { lockCampaignRow } from '@/lib/server/campaigns/lock';
import { ContentError } from '@/lib/server/content/errors';
import { requestDigest } from '@/lib/utils/battle/store/stable-json';
import type { AiFocus } from '@/types/ai';

export function terminalStatus(
    refs: Prisma.JsonValue
): 'complete' | 'failed' | 'aborted' | null {
    if (!refs || typeof refs !== 'object' || Array.isArray(refs)) return null;

    if (refs.status === 'completed') return 'complete';

    if (refs.status === 'cancelled') return 'aborted';

    return refs.status === 'failed' ? 'failed' : null;
}

export type RunInput = {
    text: string;
    focus?: AiFocus;
    sessionContext?: { sourceNoteKeys: string[] };
};

export type RunClaim = {
    replayed: boolean;
    run: {
        id: string;
        requestId: string;
        status: string;
        expiresAt: Date;
        abortRequested: boolean;
    };
};

export type RunStoreEnv = { db: PrismaClient; now: () => Date };

export async function ownThread(
    db: PrismaClient,
    caller: AssistantCaller,
    tx: Prisma.TransactionClient | PrismaClient = db
) {
    if (!caller.threadId || caller.actor.via !== 'session')
        throw new ContentError(API_ERRORS.ASSISTANT_THREAD_UNAVAILABLE, 403);

    await revalidateAssistantCaller(caller, tx);

    const thread = await tx.aiThread.findFirst({
        where: { id: caller.threadId, ...intentOwner(caller) },
        select: { id: true },
    });

    if (!thread) throw new ContentError(API_ERRORS.AI_THREAD_NOT_FOUND, 404);

    return thread.id;
}

export async function reconcileExpiredRun(
    { db, now }: RunStoreEnv,
    caller: AssistantCaller
) {
    const active = await db.assistantRun.findFirst({
        where: { activeThreadId: caller.threadId },
    });

    if (!active || active.expiresAt > now()) return;

    const receipts = await db.assistantReceipt.findMany({
        where: {
            ...intentOwner(caller),
            requestId: { startsWith: `${active.id}_` },
        },
    });

    const executor = createAssistantExecutor({ db });

    for (const receipt of receipts)
        if (receipt.effectsStatus !== 'complete')
            await executor.reconcileEffects(caller, receipt.intentId);
}

async function releaseClaimedRun(
    tx: Prisma.TransactionClient,
    caller: AssistantCaller,
    claimed: NonNullable<
        Awaited<
            ReturnType<Prisma.TransactionClient['assistantRun']['findFirst']>
        >
    >,
    now: () => Date
) {
    if (claimed.expiresAt > now())
        throw new ContentError(API_ERRORS.ASSISTANT_THREAD_BUSY, 409);

    const unsettled = await tx.assistantIntent.findMany({
        where: {
            ...intentOwner(caller),
            requestId: { startsWith: `${claimed.id}_` },
            status: { in: ['executing', 'unknown'] },
        },
        select: { id: true },
    });

    const uncertain = await tx.assistantReceipt.findMany({
        where: {
            ...intentOwner(caller),
            requestId: { startsWith: `${claimed.id}_` },
            OR: [
                { status: { in: ['executing', 'unknown'] } },
                { effectsStatus: 'unknown' },
            ],
        },
        select: { id: true },
    });

    if (unsettled.length || uncertain.length)
        throw new ContentError(
            API_ERRORS.ASSISTANT_PREVIOUS_RESULT_PENDING,
            409
        );

    await tx.assistantRun.update({
        where: { id: claimed.id },
        data: {
            activeThreadId: null,
            ...(claimed.status === 'running' && {
                status: terminalStatus(claimed.resultRefs) ?? 'failed',
                errorCode: claimed.errorCode ?? 'INTERRUPTED',
            }),
        },
    });
}

export async function claimRun(
    env: RunStoreEnv,
    caller: AssistantCaller,
    threadId: string,
    requestId: string,
    input?: RunInput
): Promise<RunClaim> {
    const { db, now } = env;

    return db.$transaction(async (tx) => {
        await ownThread(db, caller, tx);
        await lockCampaignRow(tx, caller.actor.campaignId);
        await tx.$queryRaw`SELECT id FROM ai_threads WHERE id = ${caller.threadId} FOR UPDATE`;

        const existing = await tx.assistantRun.findUnique({
            where: { threadId_requestId: { threadId, requestId } },
        });

        const requestHash = requestDigest(input ?? {});

        if (existing) {
            if (existing.requestHash !== requestHash)
                throw new ContentError(
                    API_ERRORS.ASSISTANT_REQUEST_ID_CONTENT_MISMATCH,
                    409
                );

            return { replayed: true, run: existing };
        }

        const claimed = await tx.assistantRun.findFirst({
            where: { activeThreadId: caller.threadId },
        });

        if (claimed) await releaseClaimedRun(tx, caller, claimed, now);

        const run = await tx.assistantRun.create({
            data: {
                threadId,
                requestId,
                requestHash,
                activeThreadId: caller.threadId,
                expiresAt: new Date(
                    now().getTime() + AI_LIMITS.requestDeadlineMs + RUN_GRACE_MS
                ),
                resultRefs: {
                    usage: {
                        inputTokens: null,
                        outputTokens: null,
                        partial: true,
                    },
                },
            },
        });

        if (input)
            await appendMessageInTransaction(tx, threadId, {
                id: `user-${run.id}`,
                role: 'user',
                parts: [{ type: 'text', text: input.text }],
            });

        return { replayed: false, run };
    });
}
