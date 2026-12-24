import { PrintSpellsPageClient } from './page-client';

import { requireCampaignDM } from '@/lib/server/campaigns/access';
import { readPrintSpells } from '@/lib/server/spells/print-data';

export default async function PrintSpellsPage({
    params,
    searchParams,
}: {
    params: Promise<{ id: string }>;
    searchParams: Promise<{ spell?: string }>;
}) {
    const { id } = await params;

    const { spell } = await searchParams;

    const { campaign } = await requireCampaignDM(id);

    const spells = await readPrintSpells(id);

    return (
        <PrintSpellsPageClient
            campaignName={campaign.name}
            initialSpells={spells.filter((s) => !spell || s.id === spell)}
        />
    );
}
