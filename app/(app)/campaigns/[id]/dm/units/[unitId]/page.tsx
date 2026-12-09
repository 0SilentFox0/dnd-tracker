import { UnitPageClient } from './page-client';

import { requireCampaignMember } from '@/lib/server/campaigns/access';

export default async function UnitPage({
    params,
}: {
    params: Promise<{ id: string; unitId: string }>;
}) {
    const { id, unitId } = await params;

    await requireCampaignMember(id);

    return <UnitPageClient campaignId={id} unitId={unitId} />;
}
