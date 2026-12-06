import type { ReactNode } from 'react';
import { after } from 'next/server';

import { DemoBanner } from '@/components/campaigns/demo';
import { ErrorState } from '@/components/common/states';
import { NotificationsHost } from '@/components/notifications/NotificationsHost';
import { DemoTourCoordinator } from '@/components/onboarding/DemoTourCoordinator';
import { getSessionUserId } from '@/lib/auth';
import { isDemoCopy } from '@/lib/constants/campaigns';
import { campaignKeys } from '@/lib/hooks/campaigns';
import { DemoCopyProvider } from '@/lib/hooks/demo';
import { ExtendLocaleScope } from '@/lib/i18n/extend-locale-scope';
import { getRequestLocale } from '@/lib/i18n/request-locale';
import { getTranslator } from '@/lib/i18n/translator';
import { PrefetchedQuery } from '@/lib/providers/prefetched-query';
import { getCampaignForLayout } from '@/lib/server/campaigns/access';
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

    return (
        <PrefetchedQuery queryKey={campaignKeys.system(id)} data={scope}>
            {content}
            {!isCopy && (
                <NotificationsHost campaignId={id} userId={userId} />
            )}
        </PrefetchedQuery>
    );
}
