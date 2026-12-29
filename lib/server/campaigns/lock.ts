import type { Prisma } from '@prisma/client';

export type CampaignLockMode = 'update' | 'no-key-update' | 'key-share';

export interface LockedCampaign {
    id: string;
    baseSourceId: string | null;
    baseVersion: number | null;
    contentVersion: number;
}

/** The content base comes with the lock, so the layer does not ask for it again (`rememberLayer`). */
export async function lockCampaignRow(
    tx: Pick<Prisma.TransactionClient, '$queryRaw'>,
    campaignId: string,
    mode: CampaignLockMode = 'update'
): Promise<LockedCampaign[]> {
    if (mode === 'key-share')
        return tx.$queryRaw<
            LockedCampaign[]
        >`SELECT id, "baseSourceId", "baseVersion", "contentVersion" FROM campaigns WHERE id = ${campaignId} FOR KEY SHARE`;

    return mode === 'no-key-update'
        ? tx.$queryRaw<
              LockedCampaign[]
          >`SELECT id, "baseSourceId", "baseVersion", "contentVersion" FROM campaigns WHERE id = ${campaignId} FOR NO KEY UPDATE`
        : tx.$queryRaw<
              LockedCampaign[]
          >`SELECT id, "baseSourceId", "baseVersion", "contentVersion" FROM campaigns WHERE id = ${campaignId} FOR UPDATE`;
}
