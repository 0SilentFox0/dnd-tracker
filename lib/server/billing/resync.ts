import 'server-only';
import { ACTIVE_SUBSCRIPTION_STATUSES } from '@/lib/constants/platform/plans';
import { DAY_MS } from '@/lib/constants/platform/time';
import { prisma } from '@/lib/db';
import { syncSubscriptionById } from '@/lib/server/billing/sync';
import { logger } from '@/lib/utils/common/logger';

const STALE_DAYS = 7;

const BATCH = 50;

/** Safety net for lost webhooks: re-reads live subscriptions (never-resynced first) whose period ended, whose period start is unknown or that nothing touched for a week. */
export async function resyncSubscriptions(
    now: Date = new Date()
): Promise<{ checked: number; failed: number }> {
    const due = await prisma.subscription.findMany({
        where: {
            status: { in: [...ACTIVE_SUBSCRIPTION_STATUSES] },
            OR: [
                { currentPeriodEnd: { lt: now } },
                { currentPeriodStart: null },
                { updatedAt: { lt: new Date(now.getTime() - STALE_DAYS * DAY_MS) } },
            ],
        },
        select: { id: true },
        orderBy: [{ lastResyncAt: { sort: 'asc', nulls: 'first' } }, { updatedAt: 'asc' }],
        take: BATCH,
    });

    let failed = 0;

    for (const { id } of due)
        try {
            await syncSubscriptionById(id);
        } catch (error) {
            failed++;
            logger.error('[billing] resync failed', { subscriptionId: id }, error);
        } finally {
            // every attempt rotates the row to the back, so a poisoned one cannot starve the batch
            await prisma.subscription
                .updateMany({ where: { id }, data: { lastResyncAt: new Date() } })
                .catch(() => undefined);
        }

    return { checked: due.length, failed };
}
