import { UnitPageClient } from './page-client';

import { RouteScope } from '@/lib/i18n/route-scope';
import { requireCampaignMember } from '@/lib/server/campaigns/access';

export default async function UnitPage({
    params,
}: {
    params: Promise<{ id: string; unitId: string }>;
}) {
    const { id, unitId } = await params;

    await requireCampaignMember(id);

    return (
        <RouteScope route="[id]/dm/units/[unitId]" campaignId={id}>
            <UnitPageClient campaignId={id} unitId={unitId} />
        </RouteScope>
    );
}
