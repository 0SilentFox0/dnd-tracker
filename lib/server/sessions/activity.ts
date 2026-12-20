import 'server-only';
import { prisma } from '@/lib/db';

export async function lastActivityAt(
    campaignId: string,
    since: Date
): Promise<Date> {
    const recent = { gte: since };

    const [events, logs, inventory, travel, quests, pages] = await Promise.all([
        prisma.battleEvent.aggregate({
            _max: { createdAt: true },
            where: {
                createdAt: recent,
                battle: {
                    campaignId,
                    ownerUserId: null,
                    OR: [{ completedAt: null }, { completedAt: recent }],
                },
            },
        }),
        prisma.characterLog.aggregate({
            _max: { createdAt: true },
            where: { campaignId, createdAt: recent },
        }),
        prisma.inventoryLog.aggregate({
            _max: { createdAt: true },
            where: { campaignId, createdAt: recent },
        }),
        prisma.worldTravelLog.aggregate({
            _max: { createdAt: true },
            where: { campaignId, createdAt: recent },
        }),
        prisma.quest.aggregate({
            _max: { updatedAt: true },
            where: { campaignId, updatedAt: recent },
        }),
        prisma.scenarioPage.aggregate({
            _max: { updatedAt: true },
            where: { campaignId, updatedAt: recent },
        }),
    ]);

    return new Date(
        Math.max(
            since.getTime(),
            ...[
                events._max.createdAt,
                logs._max.createdAt,
                inventory._max.createdAt,
                travel._max.createdAt,
                quests._max.updatedAt,
                pages._max.updatedAt,
            ].map((d) => d?.getTime() ?? 0)
        )
    );
}
