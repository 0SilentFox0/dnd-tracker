import { PrintSpellsPageClient } from './page-client';

import { requireCampaignDMOrDemo } from '@/lib/server/campaigns/access';
import { readPrintSpells } from '@/lib/server/spells/print-data';
import type { Spell } from '@/types/spells';

export default async function PrintSpellsPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;

    const { campaign } = await requireCampaignDMOrDemo(id);

    const [spells, spellGroups] = await readPrintSpells(id);

    const spellsForClient = spells as unknown as Spell[];

    return (
        <PrintSpellsPageClient
            campaignId={id}
            campaignName={campaign.name}
            initialSpells={spellsForClient}
            spellGroups={spellGroups.map((g) => ({ id: g.id, name: g.name }))}
        />
    );
}
