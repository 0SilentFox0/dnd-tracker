import { WorldInterfaceEditor } from '@/components/world/interface/WorldInterfaceEditor';
import { uiLayoutKeys } from '@/lib/hooks/battle-interface';
import { PrefetchedQuery } from '@/lib/providers/prefetched-query';
import { requireCampaignDM } from '@/lib/server/campaigns/access';
import { uiViewOf } from '@/lib/server/campaigns/ui-layout';

export default async function WorldInterfacePage({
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
            <WorldInterfaceEditor campaignId={id} />
        </PrefetchedQuery>
    );
}
