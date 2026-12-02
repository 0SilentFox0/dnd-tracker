import { Suspense } from 'react';

import '@/components/campaigns/dashboard/dashboard.css';
import '@/lib/server/systems/registry';
import { CampaignNotice } from '@/components/campaigns/CampaignNotice';
import { CampaignRecentSession } from '@/components/campaigns/dashboard/CampaignRecentSession';
import { CampaignWorldPreview } from '@/components/campaigns/dashboard/CampaignWorldPreview';
import { DashboardGroups } from '@/components/campaigns/dashboard/DashboardGroups';
import { DashboardHero } from '@/components/campaigns/dashboard/DashboardHero';
import { DashboardMembersPanel } from '@/components/campaigns/dashboard/DashboardMembersPanel';
import { DashboardNotices } from '@/components/campaigns/dashboard/DashboardNotices';
import { DmNextSteps } from '@/components/campaigns/dashboard/DmNextSteps';
import { DmPartyCard } from '@/components/campaigns/dashboard/DmPartyCard';
import { DmPrepPanel } from '@/components/campaigns/dashboard/DmPrepPanel';
import { PlayerHeroCard } from '@/components/campaigns/dashboard/PlayerHeroCard';
import { HudPage, HudPanel } from '@/components/hud/page';
import { GameShell } from '@/components/layout/GameShell';
import { DemoTourMenu } from '@/components/onboarding/DemoTourMenu';
import { OnboardingChecklist } from '@/components/onboarding/OnboardingChecklist';
import { ActiveQuests } from '@/components/quests/ActiveQuests';
import { SystemGate } from '@/components/systems/SystemGate';
import {
    dashboardHiddenKeys,
    DM_QUICK_SECTION_KEYS,
    dmDashboardSectionsFor,
} from '@/lib/constants/campaign-dashboard';
import { onboardingKeys } from '@/lib/hooks/onboarding';
import { getRequestLocale } from '@/lib/i18n/request-locale';
import { RouteScope } from '@/lib/i18n/route-scope';
import { getTranslator } from '@/lib/i18n/translator';
import { PrefetchedQuery } from '@/lib/providers/prefetched-query';
import { loadCampaignPage } from '@/lib/server/campaigns/load-campaign-page';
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

    const {
        campaign,
        isDM,
        isDemo,
        user,
        isTemplate,
        hasMembership,
        showDmBlocks,
        dm,
        player,
        onboarding,
    } = await loadCampaignPage(id);

    const rules = parseRules(campaign.rules);

    const hiddenKeys = dashboardHiddenKeys({
        isDM,
        isDemo,
        hasWorld: isDemo || !!player?.hasWorld,
        acquaintancesEnabled: campaign.acquaintancesEnabled,
    });

    const context = campaignSectionContext(campaign);

    const navItems = campaignGameNavigation({
        id,
        isDM,
        context,
        activeBattleId: player?.activeBattle?.battleId,
        hasWorld: !!player?.hasWorld,
        label: (section) => tCommon(`gameNavigation.${section}`),
    });

    const heroItems = navItems.filter(
        (item) =>
            !isDemo &&
            (isDM
                ? ['battle', 'world', 'scenario'].includes(item.id)
                : ['battle', 'world', 'character'].includes(item.id))
    );

    const quickSectionKeys = dmDashboardSectionsFor(context)
        .filter(
            (section) =>
                DM_QUICK_SECTION_KEYS.includes(section.key) &&
                !hiddenKeys.includes(section.key)
        )
        .map((section) => section.key);

    const page = (
        <HudPage className="campaign-dashboard hud-wide">
            <Suspense fallback={null}>
                <CampaignNotice />
            </Suspense>
            <DashboardHero
                campaignId={id}
                campaign={campaign}
                heroItems={heroItems}
                state={{ isDM, isDemo, isTemplate }}
                ruleSystemKey={rules.system.key}
                t={t}
                tGameTerms={tGameTerms}
            />
            <DashboardNotices
                campaignId={id}
                campaign={campaign}
                state={{ isDM, isDemo, isTemplate }}
                t={t}
            />

            <div className="grid min-w-0 grid-cols-1 items-stretch gap-4 lg:grid-cols-12">
                <div
                    className={`min-w-0 [&>*]:h-full ${isTemplate ? 'lg:col-span-12' : 'lg:col-span-8'}`}
                >
                    {showDmBlocks && dm && (
                        <DmPartyCard
                            campaignId={id}
                            party={dm.party}
                            canCreate={!isDemo}
                        />
                    )}
                    {player && (
                        <SystemGate system={rules.system}>
                            <PlayerHeroCard campaignId={id} data={player} />
                        </SystemGate>
                    )}
                </div>

                {showDmBlocks && dm && (
                    <aside className="min-w-0 lg:col-span-4">
                        <div className="flex h-full flex-col gap-4 [&>*:first-child]:flex-1">
                            <ActiveQuests campaignId={id} isDM={isDM} />
                            <DmPrepPanel campaignId={id} data={dm} />
                            {!isDemo && (
                                <CampaignRecentSession
                                    campaignId={id}
                                    session={dm.latestSession}
                                />
                            )}
                        </div>
                    </aside>
                )}

                {isDemo && (
                    <>
                        {dm && (
                            <div className="min-w-0 lg:col-span-8 [&>*]:h-full">
                                <CampaignWorldPreview
                                    campaignId={id}
                                    worldMap={dm.worldMap}
                                />
                            </div>
                        )}
                        <div className="min-w-0 lg:col-span-4">
                            <DemoTourMenu />
                        </div>
                    </>
                )}

                {isDM && !isTemplate && dm && (
                    <>
                        <div className="min-w-0 lg:col-span-5 [&>*]:h-full">
                            <CampaignWorldPreview
                                campaignId={id}
                                worldMap={dm.worldMap}
                            />
                        </div>
                        <div className="min-w-0 lg:col-span-4 [&>*]:h-full">
                            <DmNextSteps
                                campaignId={id}
                                sectionKeys={quickSectionKeys}
                            />
                        </div>
                    </>
                )}

                {hasMembership && (
                    <DashboardMembersPanel
                        campaignId={id}
                        campaign={campaign}
                        state={{ isDM, isTemplate }}
                        userId={user.id}
                        narrow={isDM && !isTemplate && !!dm}
                        t={t}
                    />
                )}

                {hasMembership && (
                    <div className="min-w-0 lg:col-span-12">
                        <PrefetchedQuery
                            queryKey={onboardingKeys.campaign(id)}
                            data={onboarding}
                        >
                            <OnboardingChecklist campaignId={id} />
                        </PrefetchedQuery>
                    </div>
                )}

                <div className="min-w-0 lg:col-span-12">
                    <DashboardGroups
                        campaignId={id}
                        isDM={isDM}
                        isDemo={isDemo}
                        pendingDrafts={dm?.pendingDrafts ?? 0}
                        context={context}
                        layout={{
                            hiddenKeys,
                            hostsDmBlocks: isDM && !isTemplate && !!dm,
                        }}
                        libraryCounts={dm?.libraryCounts}
                    />
                </div>
            </div>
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
