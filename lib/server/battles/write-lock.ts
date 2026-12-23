import { withCampaignRuntimeWrite } from '@/lib/server/content/write';

/** Queues behind every other campaign write; NO KEY UPDATE lets rows that only reference the campaign be inserted meanwhile. */
export const withBattleWrite = <T>(
    campaignId: string,
    callback: () => Promise<T>
): Promise<T> =>
    withCampaignRuntimeWrite(campaignId, callback, { lock: 'no-key-update' });
