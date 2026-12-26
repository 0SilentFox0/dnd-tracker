import { getCachedFeats } from '@/lib/cache/reference-data';
import { toFeatData } from '@/lib/utils/feats/row';
import type { FeatEntry } from '@/types/content/feats';

export async function loadFeatsById(
    campaignId: string,
    needed: boolean,
    preloaded?: Record<string, FeatEntry>
): Promise<Record<string, FeatEntry>> {
    if (preloaded !== undefined) return preloaded;

    if (!needed) return {};

    return Object.fromEntries(
        (await getCachedFeats(campaignId)).map(toFeatData).map((f) => [f.id, f])
    );
}
