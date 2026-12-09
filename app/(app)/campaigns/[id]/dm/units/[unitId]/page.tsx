import { UnitPageClient } from './page-client';

import { requireCampaignDM } from '@/lib/server/campaigns/access';

export default async function UnitPage({
    params,
}: {
    params: Promise<{ id: string; unitId: string }>;
}) {
    const { id, unitId } = await params;

    await requireCampaignDM(id);

    return <UnitPageClient campaignId={id} unitId={unitId} />;
}
