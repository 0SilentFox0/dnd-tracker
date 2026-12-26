import { prisma } from '@/lib/db';
import { battleSceneListSelect } from '@/lib/utils/battle/store/scene-list-select';

export function listBattleBriefs(campaignId: string) {
    return prisma.battleScene.findMany({
        where: { campaignId, ownerUserId: null },
        orderBy: { createdAt: 'desc' },
        select: { id: true, name: true, status: true },
    });
}

export async function listCampaignBattles(campaignId: string) {
    const battles = await prisma.battleScene.findMany({
        where: { campaignId, ownerUserId: null },
        orderBy: { createdAt: 'desc' },
        select: battleSceneListSelect,
    });

    return battles.map((b) => ({
        ...b,
        initiativeOrder: [] as unknown[],
        battleLog: [] as unknown[],
    }));
}
