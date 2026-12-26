import { Prisma } from '@prisma/client';

import { invalidateCampaignLists } from '@/lib/cache/campaign-list';
import {
    CampaignStatus,
    DEMO_PROVISIONING_STATUS,
} from '@/lib/constants/campaign/campaigns';
import { DAY_MS } from '@/lib/constants/platform/time';
import { prisma } from '@/lib/db';
import { getTranslator } from '@/lib/i18n/translate/translator';
import { createCampaignFromBundle } from '@/lib/server/campaigns/lifecycle/create-campaign';
import { deleteCampaignRows } from '@/lib/server/campaigns/lifecycle/delete-campaign-rows';
import {
    DemoCopyForbiddenError,
    DemoCopyTimeoutError,
} from '@/lib/server/demo/errors';
import { DEMO_RULES, demoPack } from '@/lib/server/demo/pack';
import { buildDemoCampaign } from '@/lib/server/demo/seed/build';
import { localizedDefaultAttacks } from '@/lib/utils/rules/defaults';

const STALE_PROVISIONING_MS = 120_000;

const WAIT_TIMEOUT_MS = 25_000;

const POLL_MS = 1000;

const DEFAULT_MAX_IDLE_DAYS = 30;

const CLEANUP_BATCH = 50;

type CopyRow = { id: string; status: string; updatedAt: Date };

const isReady = (row: CopyRow) => row.status !== DEMO_PROVISIONING_STATUS;

const isStale = (row: CopyRow) =>
    Date.now() - row.updatedAt.getTime() > STALE_PROVISIONING_MS;

const findCopy = (userId: string) =>
    prisma.campaign.findUnique({
        where: { demoOwnerId: userId },
        select: { id: true, status: true, updatedAt: true },
    });

const isOwnerClash = (error: unknown) =>
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002' &&
    String(error.meta?.target ?? '').includes('demoOwnerId');

async function populate(campaignId: string, userId: string) {
    await buildDemoCampaign({ campaignId, userId });
    await prisma.campaign.update({
        where: { id: campaignId },
        data: { status: CampaignStatus.ACTIVE },
    });
}

async function claimStale(campaignId: string) {
    const now = new Date();

    const { count } = await prisma.campaign.updateMany({
        where: {
            id: campaignId,
            status: DEMO_PROVISIONING_STATUS,
            updatedAt: { lt: new Date(now.getTime() - STALE_PROVISIONING_MS) },
        },
        // @updatedAt stamps the claim time
        data: { status: DEMO_PROVISIONING_STATUS },
    });

    return count === 1;
}

async function createShell(userId: string) {
    const { name, description, credits, maxLevel } = demoPack().campaign;

    const { campaign } = await createCampaignFromBundle({
        userId,
        name,
        description,
        bundle: null,
        system: DEMO_RULES.system,
        contentLocale: 'en',
        defaultAttacks: localizedDefaultAttacks(
            await getTranslator('en', 'rules')
        ),
        settings: { maxLevel, allowPlayerEdit: false },
        fields: {
            demoOwnerId: userId,
            status: DEMO_PROVISIONING_STATUS,
            credits,
        },
    });

    return campaign.id;
}

async function awaitCopy(userId: string): Promise<string> {
    const deadline = Date.now() + WAIT_TIMEOUT_MS;

    for (;;) {
        const row = await findCopy(userId);

        if (!row) throw new DemoCopyTimeoutError();

        if (isReady(row)) return row.id;

        if (isStale(row) && (await claimStale(row.id))) {
            await populate(row.id, userId);

            return row.id;
        }

        if (Date.now() >= deadline) throw new DemoCopyTimeoutError();

        await new Promise((resolve) => setTimeout(resolve, POLL_MS));
    }
}

export async function ensureDemoCopy(
    userId: string
): Promise<{ campaignId: string }> {
    const existing = await findCopy(userId);

    if (existing) {
        if (isReady(existing)) return { campaignId: existing.id };

        return { campaignId: await awaitCopy(userId) };
    }

    let campaignId: string;

    try {
        campaignId = await createShell(userId);
    } catch (error) {
        if (isOwnerClash(error)) return { campaignId: await awaitCopy(userId) };

        throw error;
    }

    await populate(campaignId, userId);
    await invalidateCampaignLists([userId]);

    return { campaignId };
}

export async function resetDemoCopy({
    campaignId,
    userId,
}: {
    campaignId: string;
    userId: string;
}): Promise<void> {
    const campaign = await prisma.campaign.findUnique({
        where: { id: campaignId },
        select: { demoOwnerId: true },
    });

    if (!campaign?.demoOwnerId || campaign.demoOwnerId !== userId)
        throw new DemoCopyForbiddenError();

    const { count } = await prisma.campaign.updateMany({
        where: {
            id: campaignId,
            demoOwnerId: userId,
            status: { not: DEMO_PROVISIONING_STATUS },
        },
        data: { status: DEMO_PROVISIONING_STATUS },
    });

    if (count === 0) {
        await awaitCopy(userId);

        return;
    }

    await populate(campaignId, userId);
}

export async function touchDemoCopy(campaignId: string): Promise<void> {
    const now = new Date();

    await prisma.campaign.updateMany({
        where: {
            id: campaignId,
            demoOwnerId: { not: null },
            OR: [
                { demoSeenAt: null },
                { demoSeenAt: { lt: new Date(now.getTime() - DAY_MS) } },
            ],
        },
        data: { demoSeenAt: now },
    });
}

export async function cleanupStaleDemoCopies(
    now: Date = new Date(),
    maxIdleDays: number = DEFAULT_MAX_IDLE_DAYS,
    signal?: AbortSignal
): Promise<{ deleted: number; failed: number }> {
    const cutoff = new Date(now.getTime() - maxIdleDays * DAY_MS);

    const stale = await prisma.campaign.findMany({
        where: {
            demoOwnerId: { not: null },
            OR: [
                { demoSeenAt: { lt: cutoff } },
                { demoSeenAt: null, createdAt: { lt: cutoff } },
            ],
        },
        select: { id: true, dmUserId: true },
        take: CLEANUP_BATCH,
    });

    const deletedOwners: string[] = [];

    try {
        for (const { id, dmUserId } of stale) {
            signal?.throwIfAborted();

            try {
                await deleteCampaignRows(prisma, id);
                deletedOwners.push(dmUserId);
            } catch (error) {
                console.error('Demo copy cleanup failed:', id, error);
            }
        }
    } finally {
        await invalidateCampaignLists(deletedOwners);
    }

    return {
        deleted: deletedOwners.length,
        failed: stale.length - deletedOwners.length,
    };
}
