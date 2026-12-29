import type { ReactNode } from 'react';

import { GameShell } from '@/components/layout/GameShell';
import { getRequestLocale } from '@/lib/i18n/locale/request-locale';
import { getTranslator } from '@/lib/i18n/translate/translator';
import type { requireCampaignMember } from '@/lib/server/campaigns/access';
import { readPlayerNavState } from '@/lib/server/campaigns/pages/dashboard';
import {
    campaignGameNavigation,
    campaignSectionContext,
} from '@/lib/utils/campaigns/game-navigation';

type Section = 'world' | 'journal' | 'character' | 'rule-book' | 'help';

export async function CampaignGameShell({
    campaign,
    viewer,
    active,
    hasWorld,
    title,
    children,
}: {
    campaign: Awaited<ReturnType<typeof requireCampaignMember>>['campaign'];
    viewer: { isDM: boolean; userId: string };
    active: Section;
    hasWorld?: boolean;
    /** For a section without a name in the top navigation */
    title?: string;
    children: ReactNode;
}) {
    const [t, player] = await Promise.all([
        getTranslator(await getRequestLocale(), 'common'),
        viewer.isDM
            ? null
            : readPlayerNavState(campaign.id, viewer.userId).catch(() => null),
    ]);

    const items = campaignGameNavigation({
        id: campaign.id,
        isDM: viewer.isDM,
        context: campaignSectionContext(campaign),
        activeBattleId: player?.activeBattleId,
        hasWorld: hasWorld ?? !!player?.hasWorld,
        label: (section) => t(`gameNavigation.${section}`),
    });

    return (
        <GameShell
            items={items}
            activeId={active}
            fit={active === 'world' || active === 'rule-book'}
            title={title ?? t(`gameNavigation.${active}`)}
            breadcrumbRootLabel={t('gameNavigation.campaign')}
        >
            {children}
        </GameShell>
    );
}
