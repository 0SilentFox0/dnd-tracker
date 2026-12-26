import { InterfaceEditor } from '@/components/battle-interface/InterfaceEditor';
import { uiLayoutKeys } from '@/lib/hooks/battle-interface';
import { PrefetchedQuery } from '@/lib/providers/prefetched-query';
import { requireCampaignDM } from '@/lib/server/campaigns/access';
import { uiViewOf } from '@/lib/server/campaigns/ui-layout';
import { parseRules } from '@/lib/utils/rules/schema';

export default async function DMInterfacePage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;

    const { campaign } = await requireCampaignDM(id);

    return (
        <PrefetchedQuery
            queryKey={uiLayoutKeys.view(id)}
            data={uiViewOf(campaign)}
        >
            <InterfaceEditor
                campaignId={id}
                rules={parseRules(campaign.rules)}
            />
        </PrefetchedQuery>
    );
}
