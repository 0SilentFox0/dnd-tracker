import 'server-only';
import { CampaignKind, isDemoCopy } from '@/lib/constants/campaign/campaigns';
import { getUserPlan } from '@/lib/server/billing/entitlements';
import { hasFeature } from '@/lib/utils/billing/plan';

/** Which of the rules actions the DM of this campaign is offered */
export async function rulesActionsOf(campaign: {
    id: string;
    kind: string;
    demoOwnerId: string | null;
    dmUserId: string;
}) {
    const demo = isDemoCopy(campaign);

    return {
        exchange: !demo,
        describe:
            !demo &&
            campaign.kind !== CampaignKind.TEMPLATE &&
            hasFeature(await getUserPlan(campaign.dmUserId), 'aiAssistant'),
    };
}
