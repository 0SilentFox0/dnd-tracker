import type { ReactNode } from 'react';
import { cookies } from 'next/headers';
import { after } from 'next/server';

import { CallHost } from '@/components/call/CallHost';
import { CallProvider } from '@/components/call/CallProvider';
import { DemoBanner } from '@/components/campaigns/demo';
import { ScaleNamesProvider } from '@/components/campaigns/ScaleNamesProvider';
import { ErrorState } from '@/components/common/states';
import { CampaignRailFrame } from '@/components/layout/CampaignRailFrame';
import { NotificationsHost } from '@/components/notifications/NotificationsHost';
import { DemoTourCoordinator } from '@/components/onboarding/DemoTourCoordinator';
import { GameSessionHost } from '@/components/sessions/GameSessionHost';
import { getSessionUserId } from '@/lib/auth';
import { CampaignRole, isDemoCopy } from '@/lib/constants/campaign/campaigns';
import { RAIL_EXPANDED_COOKIE } from '@/lib/constants/campaign/rail';
import { campaignKeys } from '@/lib/hooks/campaigns';
import { DemoCopyProvider } from '@/lib/hooks/demo';
import { getRequestLocale } from '@/lib/i18n/locale/request-locale';
import { ExtendLocaleScope } from '@/lib/i18n/scopes/extend-locale-scope';
import { getTranslator } from '@/lib/i18n/translate/translator';
import { PrefetchedQuery } from '@/lib/providers/prefetched-query';
import { getCampaignForLayout } from '@/lib/server/campaigns/access';
import { readPlayerNavState } from '@/lib/server/campaigns/pages/dashboard';
import { touchDemoCopy } from '@/lib/server/demo';
import { systemOfCampaign } from '@/lib/server/systems/campaign-system';
import { campaignSectionContext } from '@/lib/utils/campaigns/game-navigation';
import {
    campaignRailGroups,
    type RailGroup,
    railKeys,
} from '@/lib/utils/campaigns/rail-model';
import { isRuleSystemKey } from '@/lib/utils/rules/systems/meta';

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

export default async function CampaignLayout({
    children,
    params,
}: {
    children: ReactNode;
    params: Promise<{ id: string }>;
}) {
    const [{ id }, userId] = await Promise.all([params, getSessionUserId()]);

    const [campaign, system] = userId
        ? await Promise.all([
              getCampaignForLayout(id, userId),
              systemOfCampaign(id),
          ])
        : [null, null];

    if (campaign && !isRuleSystemKey(system?.key)) {
        const t = await getTranslator(await getRequestLocale(), 'rules');

        return <ErrorState error={new Error(t('validation.unknownSystem'))} />;
    }

    const isCopy = !!campaign && isDemoCopy(campaign);

    if (isCopy) after(() => touchDemoCopy(id).catch(() => undefined));

    const content = isCopy ? (
        <ExtendLocaleScope namespaces={['demoTours']}>
            <DemoCopyProvider value={isCopy}>
                <DemoTourCoordinator campaignId={id}>
                    <DemoBanner campaignId={id} />
                    {children}
                </DemoTourCoordinator>
            </DemoCopyProvider>
        </ExtendLocaleScope>
    ) : (
        children
    );

    const scope = campaign ? system : null;

    const member = campaign?.members[0];

    let rail:
        | (Awaited<ReturnType<typeof railLabels>> & {
              groups: RailGroup[];
              campaignId: string;
              notifyCampaignId?: string;
              isDM: boolean;
          })
        | null = null;

    if (campaign && member && userId) {
        const isDM = member.role === CampaignRole.DM;

        const player = isDM
            ? null
            : await readPlayerNavState(id, userId).catch(() => null);

        const groups = campaignRailGroups({
            id,
            isDM,
            context: campaignSectionContext(campaign),
            activeBattleId: player?.activeBattleId,
            hasWorld: !!player?.hasWorld,
            acquaintancesEnabled: campaign.acquaintancesEnabled,
            demoCopy: isCopy,
        });

        rail = {
            groups,
            campaignId: id,
            isDM,
            notifyCampaignId: isDM ? undefined : id,
            ...(await railLabels(groups)),
        };
    }

    const isDM = member?.role === CampaignRole.DM;

    const body = (
        <>
            {rail ? (
                <CampaignRailFrame
                    rail={rail}
                    initialExpanded={
                        (await cookies()).get(RAIL_EXPANDED_COOKIE)?.value ===
                        '1'
                    }
                >
                    {content}
                </CampaignRailFrame>
            ) : (
                content
            )}
            {!isCopy && <NotificationsHost campaignId={id} userId={userId} />}
            {!isCopy && member && (
                <GameSessionHost campaignId={id} isDM={isDM} />
            )}
        </>
    );

    return (
        <PrefetchedQuery queryKey={campaignKeys.system(id)} data={scope}>
            <ScaleNamesProvider campaignId={member ? id : ''}>
                {!isCopy && member ? (
                    <CallProvider campaignId={id} isDM={isDM}>
                        {body}
                        <CallHost campaignId={id} />
                    </CallProvider>
                ) : (
                    body
                )}
            </ScaleNamesProvider>
        </PrefetchedQuery>
    );
}
