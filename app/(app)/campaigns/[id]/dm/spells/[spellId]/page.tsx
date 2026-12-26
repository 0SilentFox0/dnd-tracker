import { SpellPageClient } from './page-client';

import { RouteScope } from '@/lib/i18n/scopes/route-scope';
import { requireCampaignMember } from '@/lib/server/campaigns/access';

export default async function SpellPage({
    params,
}: {
    params: Promise<{ id: string; spellId: string }>;
}) {
    const { id, spellId } = await params;

    await requireCampaignMember(id);

    return (
        <RouteScope route="[id]/dm/spells/[spellId]" campaignId={id}>
            <SpellPageClient campaignId={id} spellId={spellId} />
        </RouteScope>
    );
}
