import { DMFeatsPageClient } from './page-client';

import { requireCampaignMember } from '@/lib/server/campaigns/access';

export default async function DMFeatsPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;

    await requireCampaignMember(id);

    return <DMFeatsPageClient campaignId={id} />;
}
