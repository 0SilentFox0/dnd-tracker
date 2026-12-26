import type { Prisma } from '@prisma/client';

import { layeredModels } from '@/lib/db/layer/config';
import { modelDelegate } from '@/lib/db/model-delegate';
import { BUNDLE_TABLES } from '@/lib/server/templates/bundle';

export async function deleteCampaignRows(
    tx: Prisma.TransactionClient,
    campaignId: string
): Promise<void> {
    await tx.campaignContentHide.deleteMany({ where: { campaignId } });
    await tx.campaign.delete({ where: { id: campaignId } });
}

/** Published base rows are keyed by sourceCampaignId without an FK, so they outlive the template. */
export async function deleteTemplateBaseRows(
    tx: Prisma.TransactionClient,
    templateIds: string[]
): Promise<void> {
    if (!templateIds.length) return;

    for (const t of BUNDLE_TABLES) {
        const { base } = layeredModels()[t.model];

        await modelDelegate(tx, base).deleteMany({
            where: { sourceCampaignId: { in: templateIds } },
        });
    }

    await tx.unitProfileRelease.deleteMany({
        where: { sourceCampaignId: { in: templateIds } },
    });

    await tx.spellProfileRelease.deleteMany({
        where: { sourceCampaignId: { in: templateIds } },
    });
}
