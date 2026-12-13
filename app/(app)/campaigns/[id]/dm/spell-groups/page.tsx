import { DMSpellGroupsPageClient } from './page-client';

import { requireCampaignDM } from '@/lib/server/campaigns/access';

export default async function DMSpellGroupsPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;

    await requireCampaignDM(id);

    return <DMSpellGroupsPageClient campaignId={id} />;
}
