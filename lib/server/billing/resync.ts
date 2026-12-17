import 'server-only';
import { ACTIVE_SUBSCRIPTION_STATUSES } from '@/lib/constants/plans';
import { DAY_MS } from '@/lib/constants/time';
import { prisma } from '@/lib/db';
import { syncSubscriptionById } from '@/lib/server/billing/sync';
import { logger } from '@/lib/utils/common/logger';

const STALE_DAYS = 7;

const BATCH = 50;

/** Safety net for lost webhooks: re-reads live subscriptions whose period ended, whose period start is unknown or that nothing touched for a week. */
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
        orderBy: { updatedAt: 'asc' },
        take: BATCH,
    });

    let failed = 0;

    for (const { id } of due)
        try {
            await syncSubscriptionById(id);
        } catch (error) {
            failed++;
            logger.error('[billing] resync failed', { subscriptionId: id }, error);
        }

    return { checked: due.length, failed };
}
