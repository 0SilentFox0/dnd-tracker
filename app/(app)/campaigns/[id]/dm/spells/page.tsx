import { DMSpellsPageClient } from './page-client';

import { spellKeys } from '@/lib/hooks/spells';
import { RouteScope } from '@/lib/i18n/route-scope';
import { PrefetchedQuery } from '@/lib/providers/prefetched-query';
import { requireCampaignMember } from '@/lib/server/campaigns/access';
import { readSpells } from '@/lib/server/spells/read-spells';
import { readOkJson } from '@/lib/utils/api/read-json';
import type { Spell } from '@/types/spells';

export default async function DMSpellsPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;

    await requireCampaignMember(id);

    const spells = await readOkJson<Spell[]>(
        await readSpells({ id, accessChecked: true })
    );

    return (
        <RouteScope route="[id]/dm/spells" campaignId={id}>
            <PrefetchedQuery queryKey={spellKeys.list(id)} data={spells}>
                <DMSpellsPageClient campaignId={id} />
            </PrefetchedQuery>
        </RouteScope>
    );
}
