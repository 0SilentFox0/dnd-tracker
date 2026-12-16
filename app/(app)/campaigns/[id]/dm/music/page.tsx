import { DMMusicPageClient } from './page-client';

import { listTracks } from '@/lib/server/audio/track-store';
import { getCampaignPlan } from '@/lib/server/billing/entitlements';
import { requireCampaignDM } from '@/lib/server/campaigns/access';
import { limitsOf } from '@/lib/utils/billing/plan';

export default async function DMMusicPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;

    await requireCampaignDM(id);

    const [tracks, plan] = await Promise.all([
        listTracks(id),
        getCampaignPlan(id),
    ]);

    return (
        <DMMusicPageClient
            campaignId={id}
            initialTracks={tracks}
            maxTracks={limitsOf(plan).tracks}
        />
    );
}
