import 'server-only';

import { CampaignKind, isDemoCopy } from '@/lib/constants/campaigns';
import { isCallConfigured } from '@/lib/server/call/livekit';
import { getCampaignPlan } from '@/lib/server/billing/entitlements';
import { hasFeature } from '@/lib/utils/billing/plan';
import type { CallAvailability } from '@/types/call';

const OFF: CallAvailability = { configured: false, voice: false, video: false };

export async function callAvailability(campaign: {
    id: string;
    demoOwnerId?: string | null;
    kind: string;
}): Promise<CallAvailability> {
    if (isDemoCopy(campaign) || campaign.kind !== CampaignKind.CAMPAIGN)
        return OFF;

    if (!isCallConfigured()) return OFF;

    const plan = await getCampaignPlan(campaign.id);

    return {
        configured: true,
        voice: hasFeature(plan, 'callVoice'),
        video: hasFeature(plan, 'callVideo'),
    };
}
