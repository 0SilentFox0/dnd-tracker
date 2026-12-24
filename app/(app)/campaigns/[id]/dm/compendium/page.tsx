import { notFound } from 'next/navigation';

import { CompendiumImport } from '@/components/content-import/compendium/CompendiumImport';
import { requireCampaignDM } from '@/lib/server/campaigns/access';
import { systemServerOf } from '@/lib/server/systems/registry';
import { parseRules } from '@/lib/utils/rules/schema';

export default async function CompendiumPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;

    const { campaign } = await requireCampaignDM(id);

    if (!systemServerOf(parseRules(campaign.rules)).compendium) notFound();

    return <CompendiumImport campaignId={id} />;
}
