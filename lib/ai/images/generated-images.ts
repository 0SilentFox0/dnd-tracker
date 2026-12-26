import 'server-only';
import { openSlideUrls } from '@/lib/server/assistant/proposals/media';
import { urlsUsedElsewhere } from '@/lib/server/show/deck-store';
import {
    ownedSlidePath,
    removeSlideFiles,
} from '@/lib/supabase/storage/scene-slide-storage';

export type DiscardOutcome = 'removed' | 'kept' | 'foreign';

/** Deletes a generated preview unless a deck or an open slide proposal still points to it. */
export async function discardGeneratedImage(
    campaignId: string,
    url: string,
    strict = false
): Promise<DiscardOutcome> {
    if (!ownedSlidePath(campaignId, url)) return 'foreign';

    if ((await urlsUsedElsewhere(campaignId, '')).has(url)) return 'kept';

    if ((await openSlideUrls(campaignId)).includes(url)) return 'kept';

    if (strict) await removeSlideFiles(campaignId, [url], { strict: true });
    else await removeSlideFiles(campaignId, [url]);

    return 'removed';
}
