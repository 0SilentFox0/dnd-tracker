import 'server-only';
import { CampaignKind } from '@/lib/constants/campaigns';
import { requireCampaignWithMembers } from '@/lib/server/campaigns/access';
import {
    readDmDashboard,
    readPlayerDashboard,
} from '@/lib/server/campaigns/dashboard';
import { readCampaignOnboarding } from '@/lib/server/onboarding/campaign';

export async function loadCampaignPage(id: string) {
    const access = await requireCampaignWithMembers(id);

    const { campaign, isDM, isDemo, authUser: user } = access;

    const isTemplate = campaign.kind === CampaignKind.TEMPLATE;

    const isPlayer = !isDM && !isDemo;

    const hasMembership = !isTemplate && !isDemo;

    const showDmBlocks = (isDM || isDemo) && !isTemplate;

    const [dmRead, player, onboarding] = await Promise.all([
        showDmBlocks ? readDmDashboard(id).catch(() => null) : null,
        isPlayer ? readPlayerDashboard(id, user.id).catch(() => null) : null,
        // onboarding must not break the campaign page
        hasMembership
            ? readCampaignOnboarding(id, user.id, isDM).catch(() => null)
            : null,
    ]);

    const dm = dmRead && isDemo ? { ...dmRead, sourceUpdate: null } : dmRead;

    return {
        campaign,
        isDM,
        isDemo,
        user,
        isTemplate,
        isPlayer,
        hasMembership,
        showDmBlocks,
        dm,
        player,
        onboarding,
    };
}
