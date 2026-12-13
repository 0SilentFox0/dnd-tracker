import { DMSpellGroupsPageClient } from './page-client';

import { spellKeys } from '@/lib/hooks/spells';
import { PrefetchedQuery } from '@/lib/providers/prefetched-query';
import { requireCampaignDM } from '@/lib/server/campaigns/access';
import { listSpellGroupRows } from '@/lib/server/content/page-rows';

export default async function DMSpellGroupsPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;

    await requireCampaignDM(id);

    const groups = await listSpellGroupRows(id);

    return (
        <PrefetchedQuery queryKey={spellKeys.groups(id)} data={groups}>
            <DMSpellGroupsPageClient campaignId={id} />
        </PrefetchedQuery>
    );
}
