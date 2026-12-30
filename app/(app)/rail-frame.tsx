import { CampaignRailFrame } from '@/components/layout/CampaignRailFrame';
import { readLastCampaignRail } from '@/lib/server/campaigns/rail';

/** Wraps a page outside a campaign in the rail of the last one, when there is one */
export async function railWrapper(userId: string | undefined) {
    const lastRail = userId ? await readLastCampaignRail(userId) : null;

    return function inRail(children: React.ReactNode) {
        return lastRail ? (
            <CampaignRailFrame {...lastRail}>{children}</CampaignRailFrame>
        ) : (
            children
        );
    };
}
