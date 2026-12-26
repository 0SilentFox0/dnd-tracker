import { prisma } from '@/lib/db';
import { assertNotDemoCopy } from '@/lib/server/campaigns/demo-guard';
import { exportCampaign } from '@/lib/server/templates/publish/export-campaign';

export async function exportCampaignDownload(campaignId: string) {
    await assertNotDemoCopy(campaignId);

    const bundle = await exportCampaign(prisma, campaignId);

    const date = new Date().toISOString().slice(0, 10);

    return { bundle, fileName: `campaign-${campaignId}-${date}.json` };
}
