import type { Prisma } from '@prisma/client';

import { ContentError } from './errors';
import {
    bumpBatch,
    type ContentEffect,
    currentContentWrite,
    markContentDirty,
    runContentEffects,
    runContentWriteContext,
} from './write-context';

import 'server-only';
import { capacity } from '@/lib/config/capacity';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { rememberLayer } from '@/lib/db/layer/shared';
import { lockCampaignRow } from '@/lib/server/campaigns/lock';

export interface ContentWriteOptions {
    lock?: 'update' | 'no-key-update';
    timeout?: number;
    maxWait?: number;
    bump?: boolean;
}

export async function withCampaignContentWrite<T>(
    campaignId: string,
    callback: (tx: Prisma.TransactionClient) => Promise<T>,
    options: ContentWriteOptions = {}
): Promise<T> {
    const current = currentContentWrite();

    const bump = options.bump !== false;

    if (current) {
        if (current.campaignId !== campaignId)
            throw new ContentError(
                API_ERRORS.CONTENT_CROSS_CAMPAIGN_WRITE,
                403
            );

        if (bump) markContentDirty();

        return callback(current.db as Prisma.TransactionClient);
    }

    const afterCommit: ContentEffect[] = [];

    const cap = capacity();

    const result = await prisma.$transaction(
        async (tx) => {
            const rows = await lockCampaignRow(tx, campaignId, options.lock);

            if (rows.length !== 1)
                throw new ContentError(API_ERRORS.CAMPAIGN_NOT_FOUND, 404);

            return runContentWriteContext(
                campaignId,
                tx,
                () => {
                    rememberLayer(campaignId, rows[0]);

                    if (bump) markContentDirty();

                    return callback(tx);
                },
                afterCommit
            );
        },
        {
            timeout: options.timeout ?? cap.writeTxTimeoutMs,
            maxWait: options.maxWait ?? cap.writeTxMaxWaitMs,
        }
    );

    await runContentEffects(afterCommit);

    return result;
}

export const withCampaignRuntimeWrite = <T>(
    campaignId: string,
    callback: (tx: Prisma.TransactionClient) => Promise<T>,
    options: Omit<ContentWriteOptions, 'bump'> = {}
) =>
    withCampaignContentWrite(campaignId, callback, { ...options, bump: false });

/** One content-version bump for all writes of the batch; a killed process skips it. */
export async function withBatchedContentBump<T>(
    campaignId: string,
    fn: () => Promise<T>
): Promise<T> {
    if (
        currentContentWrite() ||
        bumpBatch.getStore()?.campaignId === campaignId
    )
        return fn();

    const batch = { campaignId, dirty: false };

    let failed = false;

    try {
        return await bumpBatch.run(batch, fn);
    } catch (error) {
        failed = true;
        throw error;
    } finally {
        if (batch.dirty) {
            const bump = withCampaignContentWrite(
                campaignId,
                async () => undefined
            );

            // a bump error must not mask the primary error of fn
            if (failed) await bump.catch(() => undefined);
            else await bump;
        }
    }
}
