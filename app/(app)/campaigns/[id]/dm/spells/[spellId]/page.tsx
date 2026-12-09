import { SpellPageClient } from './page-client';

import { requireCampaignMember } from '@/lib/server/campaigns/access';

export default async function SpellPage({
    params,
}: {
    params: Promise<{ id: string; spellId: string }>;
}) {
    const { id, spellId } = await params;

    await requireCampaignMember(id);

    return <SpellPageClient campaignId={id} spellId={spellId} />;
}
