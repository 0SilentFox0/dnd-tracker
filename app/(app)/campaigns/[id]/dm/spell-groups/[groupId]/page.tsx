import { redirect } from 'next/navigation';

import { SpellGroupForm } from '@/components/spells/groups/SpellGroupForm';
import { requireCampaignDM } from '@/lib/server/campaigns/access';
import { findSpellGroupRow } from '@/lib/server/content/page-rows';

export default async function EditSpellGroupPage({
    params,
}: {
    params: Promise<{ id: string; groupId: string }>;
}) {
    const { id, groupId } = await params;

    await requireCampaignDM(id);

    const row = await findSpellGroupRow(id, groupId);

    if (!row) redirect(`/campaigns/${id}/dm/spell-groups`);

    return <SpellGroupForm campaignId={id} group={row} />;
}
