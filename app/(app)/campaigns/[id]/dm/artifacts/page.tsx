import { DMArtifactsPageClient } from './page-client';

import { artifactKeys } from '@/lib/hooks/artifacts';
import { PrefetchedQuery } from '@/lib/providers/prefetched-query';
import { readArtifactRows } from '@/lib/server/artifacts/read-artifacts-list';
import { requireCampaignDM } from '@/lib/server/campaigns/access';
import { parseRules } from '@/lib/utils/rules/schema';

export default async function DMArtifactsPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;

    const { campaign } = await requireCampaignDM(id);

    const rows = await readArtifactRows(id);

    return (
        <PrefetchedQuery queryKey={artifactKeys.rows(id)} data={rows}>
            <DMArtifactsPageClient
                campaignId={id}
                system={parseRules(campaign.rules).system}
            />
        </PrefetchedQuery>
    );
}
