import { redirect } from 'next/navigation';

import { SpellGroupForm } from '@/components/spells/groups/SpellGroupForm';
import { prisma } from '@/lib/db';
import { requireCampaignDM } from '@/lib/server/campaigns/access';

export default async function EditSpellGroupPage({
    params,
}: {
    params: Promise<{ id: string; groupId: string }>;
}) {
    const { id, groupId } = await params;

    await requireCampaignDM(id);

    const row = await prisma.spellGroup.findFirst({
        where: { id: groupId, campaignId: id },
        select: { id: true, name: true, color: true, icon: true },
    });

    if (!row) redirect(`/campaigns/${id}/dm/spell-groups`);

    return <SpellGroupForm campaignId={id} group={row} />;
}
