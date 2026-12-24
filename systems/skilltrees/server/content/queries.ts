import 'server-only';
import {
    cacheTags,
    prisma,
    REFERENCE_REVALIDATE_SECONDS,
    referenceCache,
} from '@/lib/server/systems/kit';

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
