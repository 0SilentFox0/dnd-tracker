import { PrintSpellsPageClient } from './page-client';

import { requireCampaignDM } from '@/lib/server/campaigns/access';
import { readPrintSpells } from '@/lib/server/spells/print-data';
import type { Spell } from '@/types/spells';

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

    const [spells] = await readPrintSpells(id);

    const spellsForClient = (spells as unknown as Spell[]).filter(
        (s) => !spell || s.id === spell
    );

    return (
        <PrintSpellsPageClient
            campaignName={campaign.name}
            initialSpells={spellsForClient}
        />
    );
}
