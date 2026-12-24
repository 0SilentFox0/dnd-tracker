import 'server-only';
import {
    cacheTags,
    prisma,
    REFERENCE_REVALIDATE_SECONDS,
    referenceCache,
} from '@/lib/server/systems/kit';

export const listSpellOptions = (campaignId: string) =>
    prisma.spell.findMany({
        where: { campaignId },
        select: { id: true, name: true },
        orderBy: { createdAt: 'desc' },
    });

export const listMainSkillRows = (
    campaignId: string,
    by: 'createdAt' | 'name' = 'createdAt'
) =>
    prisma.mainSkill.findMany({
        where: { campaignId },
        orderBy: { [by]: 'asc' },
    });

export const findMainSkillRow = (campaignId: string, mainSkillId: string) =>
    prisma.mainSkill.findFirst({ where: { id: mainSkillId, campaignId } });

export const getCachedMainSkills = async (campaignId: string) =>
    referenceCache(
        campaignId,
        async () =>
            prisma.mainSkill.findMany({
                where: { campaignId },
                orderBy: { createdAt: 'asc' },
            }),
        [cacheTags.mainSkills(campaignId)],
        {
            tags: [cacheTags.mainSkills(campaignId)],
            revalidate: REFERENCE_REVALIDATE_SECONDS,
        }
    )();
