import { discardBattleMapBackground } from '@/lib/api/battle-map-background';
import { isRefused } from '@/lib/hooks/common';

/** Best effort, battle maps only; the server keeps a file that some map still uses. */
export async function discardUploads(campaignId: string, urls: readonly string[]) {
    for (const url of urls)
        await discardBattleMapBackground(campaignId, url).catch(() => undefined);
}

export { isRefused };
