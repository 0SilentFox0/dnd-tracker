import { CampaignStatus } from '@/lib/constants/campaign/campaigns';
import { prisma } from '@/lib/db';
import type { ActiveSessions } from '@/types/campaign/campaigns';

export async function listActiveSessions(userId: string, withShows: boolean) {
    const visibleCampaigns = { members: { some: { userId } } };

    const [battles, shows] = await Promise.all([
        prisma.battleScene.findMany({
            where: {
                campaign: visibleCampaigns,
                status: CampaignStatus.ACTIVE,
            },
            select: { id: true, campaignId: true },
        }),
        withShows
            ? prisma.campaignShow.findMany({
                  where: {
                      deckId: { not: null },
                      campaign: visibleCampaigns,
                  },
                  select: { campaignId: true },
              })
            : null,
    ]);

    return shows ? ({ battles, shows } satisfies ActiveSessions) : battles;
}
