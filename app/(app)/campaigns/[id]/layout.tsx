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
import { CampaignSystemProvider } from '@/lib/hooks/campaign-system';
import { campaignKeys } from '@/lib/hooks/campaigns';
import { DemoCopyProvider } from '@/lib/hooks/demo';
import { getRequestLocale } from '@/lib/i18n/locale/request-locale';
import { ExtendLocaleScope } from '@/lib/i18n/scopes/extend-locale-scope';
import { getTranslator } from '@/lib/i18n/translate/translator';
import { PrefetchedQuery } from '@/lib/providers/prefetched-query';
import { getCampaignForLayout } from '@/lib/server/campaigns/access';
import { buildCampaignRail } from '@/lib/server/campaigns/rail';
import { touchDemoCopy } from '@/lib/server/demo';
import { systemOfCampaign } from '@/lib/server/systems/campaign-system';
import { isRuleSystemKey } from '@/lib/utils/rules/systems/meta';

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

    const rail =
        campaign && userId
            ? await buildCampaignRail({ campaignId: id, userId, campaign })
            : null;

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
            <CampaignSystemProvider
                system={
                    scope?.key
                        ? { key: scope.key, modules: scope.modules }
                        : undefined
                }
            >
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
            </CampaignSystemProvider>
        </PrefetchedQuery>
    );
}
