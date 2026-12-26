import { UnitPageClient } from './page-client';

import { RouteScope } from '@/lib/i18n/scopes/route-scope';
import { requireCampaignMember } from '@/lib/server/campaigns/access';
import { parseRules } from '@/lib/utils/rules/schema';

export default async function UnitPage({
    params,
}: {
    params: Promise<{ id: string; unitId: string }>;
}) {
    const { id, unitId } = await params;

    const { campaign } = await requireCampaignMember(id);

    return (
        <RouteScope route="[id]/dm/units/[unitId]" campaignId={id}>
            <UnitPageClient
                campaignId={id}
                unitId={unitId}
                system={parseRules(campaign.rules).system}
            />
        </RouteScope>
    );
}
