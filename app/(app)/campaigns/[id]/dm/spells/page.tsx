import { DMSpellsPageClient } from './page-client';

import { spellKeys } from '@/lib/hooks/spells';
import { RouteScope } from '@/lib/i18n/scopes/route-scope';
import { PrefetchedQuery } from '@/lib/providers/prefetched-query';
import { requireCampaignMember } from '@/lib/server/campaigns/access';
import { readSpellRows } from '@/lib/server/spells/read-spells';

export default async function DMSpellsPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;

    await requireCampaignMember(id);

    const rows = await readSpellRows(id);

    return (
        <RouteScope route="[id]/dm/spells" campaignId={id}>
            <PrefetchedQuery queryKey={spellKeys.rows(id)} data={rows}>
                <DMSpellsPageClient campaignId={id} />
            </PrefetchedQuery>
        </RouteScope>
    );
}
