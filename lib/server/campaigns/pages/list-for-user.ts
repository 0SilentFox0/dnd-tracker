import 'server-only';
import {
    CampaignKind,
    CampaignRole,
    CampaignStatus,
} from '@/lib/constants/campaign/campaigns';
import { prisma } from '@/lib/db';
import { visibleTemplates } from '@/lib/server/templates/list-templates';
import { safeParseRules } from '@/lib/utils/rules/schema';
import { systemKeyOf } from '@/lib/utils/rules/systems';

export function isDbUnreachable(error: unknown): boolean {
    const e = error as { code?: string; message?: string };

    return (
        e?.code === 'P1001' || !!e?.message?.includes("Can't reach database")
    );
}

export async function listCampaignsForUser(userId: string) {
    const templatesQuery = prisma.campaign.findMany({
        where: {
            kind: CampaignKind.TEMPLATE,
            members: { some: { userId, role: CampaignRole.DM } },
        },
        select: {
            id: true,
            name: true,
            description: true,
            kind: true,
            visibility: true,
            locale: true,
            templateKey: true,
            rules: true,
        },
        orderBy: { updatedAt: 'desc' },
    });

    const demoCopyQuery = prisma.campaign.findUnique({
        where: { demoOwnerId: userId },
        select: { id: true },
    });

    const campaignsQuery = prisma.campaign.findMany({
        where: {
            members: { some: { userId } },
            status: CampaignStatus.ACTIVE,
            kind: CampaignKind.CAMPAIGN,
            demoOwnerId: null,
        },
        select: {
            id: true,
            name: true,
            description: true,
            coverImage: true,
            inviteCode: true,
            dmUserId: true,
            maxLevel: true,
            members: { select: { userId: true, role: true } },
        },
        orderBy: { updatedAt: 'desc' },
    });

    const [templateRows, campaigns, demoCopy] = await Promise.all([
        templatesQuery,
        campaignsQuery,
        demoCopyQuery,
    ]);

    const templates = visibleTemplates(templateRows).flatMap(
        ({ rules, ...tile }) => {
            const parsed = safeParseRules(rules);

            return parsed.ok
                ? [{ ...tile, system: systemKeyOf(parsed.rules) }]
                : [];
        }
    );

    return { campaigns, templates, demoCopyId: demoCopy?.id ?? null };
}
