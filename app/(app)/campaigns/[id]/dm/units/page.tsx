import { DMUnitsPageClient } from './page-client';

import { getCachedUnits } from '@/lib/cache/reference-data';
import { RouteScope } from '@/lib/i18n/route-scope';
import { requireCampaignMember } from '@/lib/server/campaigns/access';

export default async function DMUnitsPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;

    await requireCampaignMember(id);

    return (
        <RouteScope route="[id]/dm/units" campaignId={id}>
            <DMUnitsPageClient
                campaignId={id}
                initialUnits={await getCachedUnits(id)}
            />
        </RouteScope>
    );
}
