import 'server-only';
import { CampaignKind, isDemoCopy } from '@/lib/constants/campaign/campaigns';
import { requireCampaignWithMembers } from '@/lib/server/campaigns/access';
import {
    readDmDashboard,
    readPlayerDashboard,
} from '@/lib/server/campaigns/pages/dashboard';
import { readCampaignOnboarding } from '@/lib/server/onboarding/campaign';
import { parseRules } from '@/lib/utils/rules/schema';

export async function loadCampaignPage(id: string) {
    const access = await requireCampaignWithMembers(id);

    const { campaign, isDM, authUser: user } = access;

    const isTemplate = campaign.kind === CampaignKind.TEMPLATE;

    const isPlayer = !isDM;

    const hasMembership = !isTemplate;

    const showDmBlocks = isDM && !isTemplate;

    const rules = parseRules(campaign.rules);

    const [dmRead, player, onboarding] = await Promise.all([
        showDmBlocks ? readDmDashboard(id, rules).catch(() => null) : null,
        isPlayer
            ? readPlayerDashboard(id, user.id, rules).catch(() => null)
            : null,
        // onboarding must not break the campaign page
        hasMembership
            ? readCampaignOnboarding(id, user.id, isDM).catch(() => null)
            : null,
    ]);

    return {
        campaign,
        isDM,
        user,
        isTemplate,
        isPlayer,
        hasMembership,
        showDmBlocks,
        dm:
            dmRead && isDemoCopy(campaign)
                ? { ...dmRead, sourceUpdate: null }
                : dmRead,
        player,
        onboarding,
    };
}
