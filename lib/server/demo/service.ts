import { Prisma } from '@prisma/client';

import { DEMO_CAMPAIGN, DEMO_RULES } from '@/data/example-demo-content';
import { invalidateCampaignLists } from '@/lib/cache/campaign-list';
import {
    CampaignStatus,
    DEMO_PROVISIONING_STATUS,
} from '@/lib/constants/campaigns';
import { DAY_MS } from '@/lib/constants/time';
import { prisma } from '@/lib/db';
import { createCampaignFromBundle } from '@/lib/server/campaigns/create-campaign';
import { deleteCampaignRows } from '@/lib/server/campaigns/delete-campaign-rows';
import {
    DemoCopyForbiddenError,
    DemoCopyTimeoutError,
} from '@/lib/server/demo/errors';
import { buildDemoCampaign } from '@/lib/server/demo/seed/build';

const STALE_PROVISIONING_MS = 120_000;

const WAIT_TIMEOUT_MS = 30_000;

const POLL_MS = 1000;

const DEFAULT_MAX_IDLE_DAYS = 30;

type CopyRow = { id: string; status: string; createdAt: Date };

const isReady = (row: CopyRow) => row.status !== DEMO_PROVISIONING_STATUS;

const isStale = (row: CopyRow) =>
    Date.now() - row.createdAt.getTime() > STALE_PROVISIONING_MS;

const findCopy = (userId: string) =>
    prisma.campaign.findUnique({
        where: { demoOwnerId: userId },
        select: { id: true, status: true, createdAt: true },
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

async function createShell(userId: string) {
    const { campaign } = await createCampaignFromBundle({
        userId,
        name: DEMO_CAMPAIGN.name,
        description: DEMO_CAMPAIGN.description,
        bundle: null,
        system: DEMO_RULES.system,
        contentLocale: 'en',
        settings: { maxLevel: 20, allowPlayerEdit: false },
        fields: {
            demoOwnerId: userId,
            status: DEMO_PROVISIONING_STATUS,
            credits: DEMO_CAMPAIGN.credits,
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

        if (isStale(row)) {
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

        if (!isStale(existing)) return { campaignId: await awaitCopy(userId) };

        await populate(existing.id, userId);

        return { campaignId: existing.id };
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

    await prisma.campaign.update({
        where: { id: campaignId },
        data: { status: DEMO_PROVISIONING_STATUS },
    });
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
    maxIdleDays: number = DEFAULT_MAX_IDLE_DAYS
): Promise<{ deleted: number }> {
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
    });

    for (const { id } of stale) await deleteCampaignRows(prisma, id);

    await invalidateCampaignLists(stale.map((c) => c.dmUserId));

    return { deleted: stale.length };
}
