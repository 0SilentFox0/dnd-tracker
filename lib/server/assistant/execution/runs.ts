import type { Prisma, PrismaClient } from '@prisma/client';

import { intentOwner, intentSummary } from './intent-store';
import { claimRun, ownThread, reconcileLastRun, type RunClaim, type RunInput, type RunStoreEnv, terminalStatus } from './run-claim';
import { releaseCompletedRun } from './run-lease';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { assistantRequestIdSchema } from '@/lib/schemas/ai/ai';
import { actionResultSchema } from '@/lib/schemas/ai/assistant';
import type { AssistantCaller } from '@/lib/server/assistant/types';
import { ContentError } from '@/lib/server/content/errors';
import { publicToolData } from '@/lib/utils/common/public-tool-data';
import type { AiUsage } from '@/types/ai';

export { RUN_GRACE_MS } from '@/lib/constants/platform/assistant';

function publicRunStatus(status: string, refs: Prisma.JsonValue) {
    const terminal = terminalStatus(refs);

    return terminal === 'complete'
        ? 'completed'
        : terminal === 'aborted'
          ? 'cancelled'
          : (terminal ?? status);
}

type RunResult = {
    status: 'completed' | 'cancelled' | 'failed';
    usage?: AiUsage;
    errorCode?: string;
};

const requestIdsOf = (rows: { id: string }[]) =>
    rows.map((r) => ({ requestId: { startsWith: `${r.id}_` } }));

async function loadRunActivity(
    db: PrismaClient,
    caller: AssistantCaller,
    rows: { id: string }[]
) {
    const receipts = await db.assistantReceipt.findMany({
        where: { ...intentOwner(caller), OR: requestIdsOf(rows) },
        orderBy: { createdAt: 'desc' },
        take: 100,
        select: {
            id: true,
            intentId: true,
            status: true,
            effectsStatus: true,
            result: true,
        },
    });

    const intents = await db.assistantIntent.findMany({
        where: {
            ...intentOwner(caller),
            OR: requestIdsOf(rows),
            status: { in: ['pending', 'executing', 'unknown'] },
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
        select: {
            id: true,
            actionId: true,
            status: true,
            summary: true,
            targets: true,
            expiresAt: true,
            channel: true,
            createdAt: true,
            legacyProposalId: true,
        },
    });

    return { receipts, intents };
}

async function readRuns(
    { db, now }: RunStoreEnv,
    caller: AssistantCaller,
    requestId?: string
) {
    if (
        requestId !== undefined &&
        !assistantRequestIdSchema.safeParse(requestId).success
    )
        throw new ContentError(API_ERRORS.INVALID_REQUEST_ID, 400);

    const threadId = await ownThread(db, caller);

    const rows = await db.assistantRun.findMany({
        where: { threadId, ...(requestId && { requestId }) },
        orderBy: { createdAt: 'desc' },
        take: 30,
        select: {
            id: true,
            requestId: true,
            status: true,
            expiresAt: true,
            abortRequested: true,
            resultRefs: true,
            activeThreadId: true,
        },
    });

    if (!rows.length) return { runs: [], receipts: [], intents: [] };

    const { receipts, intents } = await loadRunActivity(db, caller, rows);

    return {
        intents: intents.map(intentSummary),
        runs: rows.map((r) => ({
            requestId: r.requestId,
            status:
                r.status === 'running' &&
                !terminalStatus(r.resultRefs) &&
                r.expiresAt <= now()
                    ? 'interrupted'
                    : publicRunStatus(r.status, r.resultRefs),
            abortRequested: r.abortRequested,
            holdsThread: r.activeThreadId !== null,
            expiresAt: r.expiresAt.toISOString(),
        })),
        receipts: receipts.map((r) => ({
            id: r.id,
            intentId: r.intentId,
            status: r.status,
            effectsStatus: r.effectsStatus,
            result: actionResultSchema.safeParse(r.result).success
                ? publicToolData(actionResultSchema.parse(r.result))
                : null,
        })),
    };
}

export function createAssistantRunStore(
    options: { db?: PrismaClient; now?: () => Date } = {}
) {
    const env: RunStoreEnv = {
        db: options.db ?? prisma,
        now: options.now ?? (() => new Date()),
    };

    const { db } = env;

    async function beginAssistantRun(
        caller: AssistantCaller,
        requestId: string,
        input?: RunInput
    ): Promise<RunClaim> {
        if (!assistantRequestIdSchema.safeParse(requestId).success)
            throw new ContentError(API_ERRORS.INVALID_REQUEST_ID, 400);

        // Recovery may settle effects, but must never retry a business write or external charge.
        const threadId = await ownThread(db, caller);

        await reconcileLastRun(env, caller, threadId);

        return claimRun(env, caller, threadId, requestId, input);
    }

    async function recordAssistantRunUsage(
        runId: string,
        usage: AiUsage
    ): Promise<void> {
        await db.assistantRun.updateMany({
            where: { id: runId, status: 'running' },
            data: { resultRefs: { usage: { ...usage, partial: true } } },
        });
    }

    async function finishAssistantRun(
        runId: string,
        result: RunResult
    ): Promise<void> {
        // Retain active lease until deadline + grace even if the provider ignores abort;
        // releaseAssistantRun gives it up for a run that ended by itself.
        // requestId mapping is retained with receipts (no eager terminal-run deletion).
        await db.assistantRun.updateMany({
            where: { id: runId, status: 'running' },
            data: {
                errorCode: result.errorCode ?? null,
                resultRefs: {
                    status: result.status,
                    usage: {
                        ...(result.usage ?? {
                            inputTokens: null,
                            outputTokens: null,
                            partial: true,
                        }),
                    },
                } as Prisma.InputJsonValue,
            },
        });
    }

    /** Only for a run with no tool call at work: a closed stream, or a failure before the provider call. */
    const releaseAssistantRun = (
        caller: AssistantCaller,
        runId: string,
        outcome?: 'completed' | 'failed'
    ) => releaseCompletedRun(db, caller, runId, outcome);

    const readAssistantRuns = (caller: AssistantCaller, requestId?: string) =>
        readRuns(env, caller, requestId);

    async function cancelAssistantRun(
        caller: AssistantCaller,
        requestId: string
    ) {
        const threadId = await ownThread(db, caller);

        await db.assistantRun.updateMany({
            where: { threadId, requestId, status: 'running' },
            data: { abortRequested: true },
        });

        return readAssistantRuns(caller);
    }

    return {
        beginAssistantRun,
        recordAssistantRunUsage,
        finishAssistantRun,
        releaseAssistantRun,
        readAssistantRuns,
        cancelAssistantRun,
    };
}

const store = createAssistantRunStore();

export const {
    beginAssistantRun,
    recordAssistantRunUsage,
    finishAssistantRun,
    releaseAssistantRun,
    readAssistantRuns,
    cancelAssistantRun,
} = store;

export async function isAssistantRunCancelled(runId: string): Promise<boolean> {
    const run = await prisma.assistantRun.findUnique({
        where: { id: runId },
        select: { abortRequested: true },
    });

    return !run || run.abortRequested;
}
