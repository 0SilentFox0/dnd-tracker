import type { Prisma, PrismaClient } from '@prisma/client';

import { intentOwner } from './intent-store';

import 'server-only';
import { conflict } from '@/lib/server/assistant/errors';
import type { AssistantCaller } from '@/lib/server/assistant/types';

type Tx = Prisma.TransactionClient;

/** Whether an action of the run still executes or ended with an unknown result. */
export async function hasUnsettledActions(
    tx: Tx,
    caller: AssistantCaller,
    runId: string
): Promise<boolean> {
    const owned = {
        ...intentOwner(caller),
        requestId: { startsWith: `${runId}_` },
    };

    const [intent, receipt] = await Promise.all([
        tx.assistantIntent.findFirst({
            where: { ...owned, status: { in: ['executing', 'unknown'] } },
            select: { id: true },
        }),
        tx.assistantReceipt.findFirst({
            where: {
                ...owned,
                OR: [
                    { status: { in: ['executing', 'unknown'] } },
                    { effectsStatus: 'unknown' },
                ],
            },
            select: { id: true },
        }),
    ]);

    return !!intent || !!receipt;
}

/** Every write of a chat run passes here in its own transaction: a run that gave its thread up can write no more. */
export async function assertRunHoldsThread(
    tx: Tx,
    { runId }: AssistantCaller
): Promise<void> {
    if (!runId) return;

    // KEY SHARE waits only for the release (it changes a unique column), not for usage or a stop request
    const held = await tx.$queryRaw<
        Array<{ id: string }>
    >`SELECT id FROM assistant_runs WHERE id = ${runId} AND "activeThreadId" IS NOT NULL FOR KEY SHARE`;

    if (!held.length) throw conflict();
}

/** Frees the thread of an ended run at once; 'failed' only for a run that never reached the provider. Returns false and leaves the lease when a stop was asked for or an action is not settled. */
export async function releaseCompletedRun(
    db: PrismaClient,
    caller: AssistantCaller,
    runId: string,
    outcome: 'completed' | 'failed' = 'completed'
): Promise<boolean> {
    return db.$transaction(async (tx) => {
        const [run] = await tx.$queryRaw<
            Array<{ id: string }>
        >`SELECT id FROM assistant_runs WHERE id = ${runId} AND "activeThreadId" IS NOT NULL AND NOT "abortRequested" AND "resultRefs"->>'status' = ${outcome} FOR UPDATE`;

        if (!run || (await hasUnsettledActions(tx, caller, runId)))
            return false;

        await tx.assistantRun.update({
            where: { id: runId },
            data: {
                status: outcome === 'completed' ? 'complete' : outcome,
                activeThreadId: null,
            },
        });

        return true;
    });
}
