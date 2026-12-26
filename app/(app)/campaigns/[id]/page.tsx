import { Suspense } from 'react';

import { ActiveQuestsPanel } from './active-quests-panel';

import '@/components/campaigns/dashboard/dashboard.css';
import '@/lib/server/systems/registry';
import { CampaignNotice } from '@/components/campaigns/CampaignNotice';
import { DashboardGrid } from '@/components/campaigns/dashboard/DashboardGrid';
import { DashboardHero } from '@/components/campaigns/dashboard/DashboardHero';
import { DashboardNotices } from '@/components/campaigns/dashboard/DashboardNotices';
import { HudPage } from '@/components/hud/page';
import { GameShell } from '@/components/layout/GameShell';
import { isDemoCopy } from '@/lib/constants/campaign/campaigns';
import { getRequestLocale } from '@/lib/i18n/locale/request-locale';
import { RouteScope } from '@/lib/i18n/scopes/route-scope';
import { getTranslator } from '@/lib/i18n/translate/translator';
import { loadCampaignPage } from '@/lib/server/campaigns/pages/load-campaign-page';
import {
    campaignGameNavigation,
    campaignSectionContext,
} from '@/lib/utils/campaigns/game-navigation';
import { parseRules } from '@/lib/utils/rules/schema';

export default async function CampaignDetailPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;

    const locale = await getRequestLocale();

    const [t, tCommon, tGameTerms] = await Promise.all([
        getTranslator(locale, 'dashboard'),
        getTranslator(locale, 'common'),
        getTranslator(locale, 'gameTerms'),
    ]);

    const data = await loadCampaignPage(id);

    const { campaign, isDM, user, isTemplate, player } = data;

    const rules = parseRules(campaign.rules);

    const demoCopy = isDemoCopy(campaign);

    const context = campaignSectionContext(campaign);

    const navItems = campaignGameNavigation({
        id,
        isDM,
        context,
        activeBattleId: player?.activeBattle?.battleId,
        hasWorld: !!player?.worldMap,
        label: (section) => tCommon(`gameNavigation.${section}`),
    });

    const heroItems = navItems.filter((item) =>
        isDM
            ? ['battle', 'world', 'scenario'].includes(item.id)
            : ['battle', 'world', 'character'].includes(item.id)
    );

    const page = (
        <HudPage className="campaign-dashboard hud-wide">
            <Suspense fallback={null}>
                <CampaignNotice />
            </Suspense>
            <DashboardHero
                campaignId={id}
                campaign={{
                    ...campaign,
                    inviteCode: demoCopy ? null : campaign.inviteCode,
                }}
                heroItems={heroItems}
                state={{
                    isDM,
                    isOwner: campaign.dmUserId === user.id,
                    isTemplate,
                    isDemoCopy: demoCopy,
                }}
                ruleSystemKey={rules.system.key}
                t={t}
                tGameTerms={tGameTerms}
            />
            <DashboardNotices
                campaignId={id}
                campaign={campaign}
                state={{ isDM, isTemplate }}
                t={t}
            />

            <DashboardGrid
                campaignId={id}
                data={data}
                demoCopy={demoCopy}
                context={context}
                system={rules.system}
                quests={<ActiveQuestsPanel campaignId={id} isDM={isDM} />}
                t={t}
            />
        </HudPage>
    );

    return (
        <RouteScope route="[id]" campaignId={id}>
            <GameShell
                items={navItems}
                activeId="overview"
                title={tCommon('gameNavigation.dashboard')}
                breadcrumbRootLabel={tCommon('gameNavigation.campaign')}
            >
                {page}
            </GameShell>
        </RouteScope>
    );
}
