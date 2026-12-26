import 'server-only';
import {
    NOTIFICATIONS_LIST_LIMIT,
    type NotificationType,
} from '@/lib/constants/platform/notifications';
import { prisma } from '@/lib/db';
import type { MyNotification } from '@/types/platform/notifications';

export interface ReadFilter {
    campaignId?: string;
    ids?: string[];
    types?: NotificationType[];
    refIds?: string[];
}

export async function listUnread(
    userId: string,
    campaignId?: string
): Promise<MyNotification[]> {
    const rows = await prisma.playerNotification.findMany({
        where: {
            userId,
            readAt: null,
            campaign: { members: { some: { userId } } },
            ...(campaignId ? { campaignId } : {}),
        },
        orderBy: { createdAt: 'desc' },
        take: NOTIFICATIONS_LIST_LIMIT,
        select: {
            id: true,
            type: true,
            refId: true,
            href: true,
            createdAt: true,
            campaignId: true,
            campaign: { select: { name: true } },
        },
    });

    return rows.map((r) => ({
        id: r.id,
        type: r.type as NotificationType,
        refId: r.refId,
        href: r.href,
        createdAt: r.createdAt.toISOString(),
        campaignId: r.campaignId,
        campaignName: r.campaign.name,
    }));
}

export async function markRead(
    userId: string,
    { campaignId, ids, types, refIds }: ReadFilter
): Promise<number> {
    const { count } = await prisma.playerNotification.updateMany({
        where: {
            userId,
            readAt: null,
            ...(campaignId ? { campaignId } : {}),
            ...(ids ? { id: { in: ids } } : {}),
            ...(types?.length ? { type: { in: types } } : {}),
            ...(refIds?.length ? { refId: { in: refIds } } : {}),
        },
        data: { readAt: new Date() },
    });

    return count;
}
