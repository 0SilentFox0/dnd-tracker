import { discardBattleMapBackground } from '@/lib/api/battle-map-background';
import { ApiError } from '@/lib/api/client';

/** Best effort, battle maps only; the server keeps a file that some map still uses. */
export async function discardUploads(campaignId: string, urls: readonly string[]) {
    for (const url of urls)
        await discardBattleMapBackground(campaignId, url).catch(() => undefined);
}

/**
 * True when the server surely did not take the request. Without an answer, or with one from the gateway, it may
 * still be running, and a discard could delete a file right before the row that points to it is written.
 */
export const isRefused = (error: unknown) => error instanceof ApiError && error.status < 502;
