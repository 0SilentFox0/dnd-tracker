import { AccountShell } from '@/components/layout/account/AccountShell';
import { CampaignRailFrame } from '@/components/layout/CampaignRailFrame';
import { hasDmRole } from '@/lib/server/campaigns/pages/has-dm-role';
import { readLastCampaignRail } from '@/lib/server/campaigns/rail';

/** The account shell, inside the rail of the last campaign when there is one */
export async function accountFrame(
    userId: string | undefined,
    children: React.ReactNode
) {
    const [dmTools, lastRail] = userId
        ? await Promise.all([hasDmRole(userId), readLastCampaignRail(userId)])
        : [false, null];

    const shell = <AccountShell dmTools={dmTools}>{children}</AccountShell>;

    return lastRail ? (
        <CampaignRailFrame {...lastRail}>{shell}</CampaignRailFrame>
    ) : (
        shell
    );
}
