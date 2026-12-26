import 'server-only';
import {
    cacheTags,
    prisma,
    REFERENCE_REVALIDATE_SECONDS,
    referenceCache,
} from '@/lib/server/systems/kit';

export async function getCachedCareers(campaignId: string) {
    return referenceCache(
        campaignId,
        async () =>
            prisma.career.findMany({
                where: { campaignId },
                orderBy: { name: 'asc' },
            }),
        [cacheTags.careers(campaignId)],
        {
            tags: [cacheTags.careers(campaignId)],
            revalidate: REFERENCE_REVALIDATE_SECONDS,
        }
    )();
}
