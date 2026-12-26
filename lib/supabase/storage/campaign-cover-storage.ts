import {
    resolveImageForPersistence,
    YEAR_CACHE_SECONDS,
} from '@/lib/supabase/storage/image-storage';

export const CAMPAIGN_COVERS_BUCKET = 'campaign-covers';

export const resolveCoverForPersistence = (
    cover: string | null,
    campaignId: string
) =>
    resolveImageForPersistence(cover, {
        campaignId,
        bucket: CAMPAIGN_COVERS_BUCKET,
        cacheControl: YEAR_CACHE_SECONDS,
    });
