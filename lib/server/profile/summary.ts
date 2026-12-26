import 'server-only';
import '@/lib/server/systems/registry';
import { CampaignKind, CampaignStatus } from '@/lib/constants/campaign/campaigns';
import { CharacterStatus, CharacterType } from '@/lib/constants/characters';
import { prisma } from '@/lib/db';
import { parseRules } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { ownColumnsOf } from '@/lib/utils/rules/systems/stats';
import type { ProfileSummary } from '@/types/platform/profile';

const RECENT_CAMPAIGNS = 5;

const RECENT_CHARACTERS = 6;

const LIVE_CAMPAIGN = {
    status: CampaignStatus.ACTIVE,
    kind: CampaignKind.CAMPAIGN,
    demoOwnerId: null,
};

export async function getProfileSummary(
    userId: string
): Promise<ProfileSummary> {
    const [campaigns, characters, recent, heroes] = await Promise.all(
        [
            prisma.campaignMember.count({
                where: { userId, campaign: LIVE_CAMPAIGN },
            }),
            prisma.character.count({
                where: {
                    controlledBy: userId,
                    type: CharacterType.PLAYER,
                    status: CharacterStatus.ACTIVE,
                    campaign: LIVE_CAMPAIGN,
                },
            }),
            prisma.campaignMember.findMany({
                where: { userId, campaign: LIVE_CAMPAIGN },
                orderBy: { campaign: { updatedAt: 'desc' } },
                take: RECENT_CAMPAIGNS,
                select: {
                    role: true,
                    campaign: {
                        select: { id: true, name: true, updatedAt: true },
                    },
                },
            }),
            prisma.character.findMany({
                where: {
                    controlledBy: userId,
                    type: CharacterType.PLAYER,
                    status: CharacterStatus.ACTIVE,
                    campaign: LIVE_CAMPAIGN,
                },
                orderBy: { updatedAt: 'desc' },
                take: RECENT_CHARACTERS,
                select: {
                    id: true,
                    name: true,
                    level: true,
                    class: true,
                    avatar: true,
                    campaignId: true,
                    campaign: { select: { name: true, rules: true } },
                },
            }),
        ]
    );

    return {
        campaigns,
        characters,
        recentCampaigns: recent.map((m) => ({
            id: m.campaign.id,
            name: m.campaign.name,
            role: m.role,
            updatedAt: m.campaign.updatedAt.toISOString(),
        })),
        recentCharacters: heroes.map((c) => ({
            id: c.id,
            name: c.name,
            level: ownColumnsOf(
                ruleSystemOf(parseRules(c.campaign.rules)),
                c
            )('level'),
            className: c.class,
            avatar: c.avatar,
            campaignId: c.campaignId,
            campaignName: c.campaign.name,
        })),
    };
}
