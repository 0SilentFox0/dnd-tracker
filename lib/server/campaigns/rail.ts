import { cookies } from 'next/headers';

import 'server-only';
import { CampaignRole, isDemoCopy } from '@/lib/constants/campaign/campaigns';
import {
    RAIL_CAMPAIGN_COOKIE,
    RAIL_EXPANDED_COOKIE,
} from '@/lib/constants/campaign/rail';
import { getRequestLocale } from '@/lib/i18n/locale/request-locale';
import { getTranslator } from '@/lib/i18n/translate/translator';
import { getCampaignForLayout } from '@/lib/server/campaigns/access';
import { readPlayerNavState } from '@/lib/server/campaigns/pages/dashboard';
import { systemOfCampaign } from '@/lib/server/systems/campaign-system';
import { campaignSectionContext } from '@/lib/utils/campaigns/game-navigation';
import {
    campaignRailGroups,
    type RailGroup,
    railKeys,
} from '@/lib/utils/campaigns/rail-model';
import { isRuleSystemKey } from '@/lib/utils/rules/systems/meta';

const CAMPAIGN_ID = /^[\w-]{1,64}$/;

const COMMON_LABELS: Record<string, string> = {
    overview: 'gameNavigation.dashboard',
    journal: 'gameNavigation.journal',
    world: 'gameNavigation.world',
    battle: 'gameNavigation.battle',
    character: 'gameNavigation.rail.character',
    itemsMagic: 'gameNavigation.rail.itemsMagic',
};

async function railLabels(groups: RailGroup[]) {
    const locale = await getRequestLocale();

    const [common, dashboard] = await Promise.all([
        getTranslator(locale, 'common'),
        getTranslator(locale, 'dashboard'),
    ]);

    return {
        labels: {
            nav: common('gameNavigation.rail.label'),
            more: common('gameNavigation.rail.more'),
            home: common('gameNavigation.rail.home'),
            expand: common('gameNavigation.rail.expand'),
            collapse: common('gameNavigation.rail.collapse'),
            skip: common('gameNavigation.rail.skip'),
            settings: common('gameNavigation.rail.settings'),
            help: common('gameNavigation.rail.help'),
            unread: common('notifications.new'),
        },
        names: Object.fromEntries(
            railKeys(groups).map((key) => [
                key,
                COMMON_LABELS[key]
                    ? common(COMMON_LABELS[key])
                    : key === 'compendium'
                      ? dashboard('page.compendium.action')
                      : dashboard(`sections.${key}.title`),
            ])
        ),
    };
}

/** `campaign` must come from `getCampaignForLayout` of the same user: its members decide access */
export async function buildCampaignRail({
    campaignId,
    userId,
    campaign,
}: {
    campaignId: string;
    userId: string;
    campaign: NonNullable<Awaited<ReturnType<typeof getCampaignForLayout>>>;
}) {
    const member = campaign.members[0];

    if (!member) return null;

    const isDM = member.role === CampaignRole.DM;

    const player = isDM
        ? null
        : await readPlayerNavState(campaignId, userId).catch(() => null);

    const groups = campaignRailGroups({
        id: campaignId,
        isDM,
        context: campaignSectionContext(campaign),
        activeBattleId: player?.activeBattleId,
        hasWorld: !!player?.hasWorld,
        acquaintancesEnabled: campaign.acquaintancesEnabled,
        demoCopy: isDemoCopy(campaign),
    });

    return {
        groups,
        campaignId,
        isDM,
        notifyCampaignId: isDM ? undefined : campaignId,
        ...(await railLabels(groups)),
    };
}

async function railOfMember(campaignId: string, userId: string) {
    const [campaign, system] = await Promise.all([
        getCampaignForLayout(campaignId, userId),
        systemOfCampaign(campaignId),
    ]);

    if (!campaign || !isRuleSystemKey(system?.key)) return null;

    return buildCampaignRail({ campaignId, userId, campaign });
}

/** The rail of the last opened campaign for pages outside one; a stale or foreign cookie gives none */
export async function readLastCampaignRail(userId: string) {
    const store = await cookies();

    const campaignId = store.get(RAIL_CAMPAIGN_COOKIE)?.value;

    if (!campaignId || !CAMPAIGN_ID.test(campaignId)) return null;

    const rail = await railOfMember(campaignId, userId).catch(() => null);

    return (
        rail && {
            rail,
            initialExpanded: store.get(RAIL_EXPANDED_COOKIE)?.value === '1',
        }
    );
}
