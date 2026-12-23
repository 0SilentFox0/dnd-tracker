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
import { DmPartyCard } from '@/components/campaigns/dashboard/DmPartyCard';
import { DmPrepPanel } from '@/components/campaigns/dashboard/DmPrepPanel';
import { PlayerHeroSection } from '@/components/campaigns/dashboard/PlayerHeroSection';
import { HudPage } from '@/components/hud/page';
import { GameShell } from '@/components/layout/GameShell';
import { DemoTourMenu } from '@/components/onboarding/DemoTourMenu';
import { OnboardingChecklist } from '@/components/onboarding/OnboardingChecklist';
import { ActiveQuests } from '@/components/quests/ActiveQuests';
import { dashboardHiddenKeys } from '@/lib/constants/campaign-dashboard';
import { isDemoCopy } from '@/lib/constants/campaigns';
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
        user,
        isTemplate,
        hasMembership,
        showDmBlocks,
        dm,
        player,
        onboarding,
    } = await loadCampaignPage(id);

    const rules = parseRules(campaign.rules);

    const demoCopy = isDemoCopy(campaign);

    const hiddenKeys = dashboardHiddenKeys({
        isDM,
        hasWorld: !!player?.worldMap,
        acquaintancesEnabled: campaign.acquaintancesEnabled,
        demoCopy,
    });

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

    const checklist = hasMembership && (
        <div className="min-w-0 lg:col-span-12">
            <PrefetchedQuery
                queryKey={onboardingKeys.campaign(id)}
                data={onboarding}
            >
                <OnboardingChecklist campaignId={id} />
            </PrefetchedQuery>
        </div>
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

            <div className="grid min-w-0 grid-cols-1 items-stretch gap-4 lg:grid-cols-12">
                {demoCopy && checklist}

                <div
                    className={`min-w-0 [&>*]:h-full ${isTemplate ? 'lg:col-span-12' : 'lg:col-span-8'}`}
                >
                    {showDmBlocks && dm && (
                        <DmPartyCard
                            campaignId={id}
                            party={dm.party}
                            canCreate
                        />
                    )}
                    {player && (
                        <PlayerHeroSection
                            campaignId={id}
                            data={player}
                            system={rules.system}
                        />
                    )}
                </div>

                {showDmBlocks && dm && (
                    <aside className="min-w-0 lg:col-span-4">
                        <div className="flex h-full flex-col gap-4 [&>*:first-child]:flex-1">
                            <ActiveQuests campaignId={id} isDM={isDM} />
                            <DmPrepPanel campaignId={id} data={dm} />
                            <CampaignRecentSession
                                campaignId={id}
                                session={dm.latestSession}
                                gameSession={dm.lastGameSession}
                            />
                        </div>
                    </aside>
                )}

                {player && !isTemplate && (
                    <aside className="min-w-0 lg:col-span-4">
                        <div className="flex h-full flex-col gap-4">
                            <ActiveQuests campaignId={id} isDM={isDM} />
                            {player.worldMap && (
                                <div className="min-h-0 flex-1 [&>*]:h-full">
                                    <CampaignWorldPreview
                                        href={`/campaigns/${id}/world`}
                                        worldMap={player.worldMap}
                                        flush
                                    />
                                </div>
                            )}
                        </div>
                    </aside>
                )}

                {isDM && !isTemplate && dm && (
                    <>
                        <div className="min-w-0 lg:col-span-6 [&>*]:h-full">
                            <CampaignWorldPreview
                                href={`/campaigns/${id}/dm/world`}
                                worldMap={dm.worldMap}
                            />
                        </div>
                    </>
                )}

                {demoCopy && (
                    <div className="min-w-0 lg:col-span-12">
                        <DemoTourMenu />
                    </div>
                )}

                {isDM && hasMembership && !demoCopy && (
                    <DashboardMembersPanel
                        campaignId={id}
                        campaign={{
                            ...campaign,
                            inviteCode: demoCopy ? null : campaign.inviteCode,
                        }}
                        state={{ isDM, isTemplate }}
                        userId={user.id}
                        narrow={isDM && !isTemplate && !!dm}
                        t={t}
                    />
                )}

                {!demoCopy && checklist}

                {isDM && (
                    <div className="min-w-0 lg:col-span-12">
                        <DashboardGroups
                            campaignId={id}
                            pendingDrafts={dm?.pendingDrafts ?? 0}
                            context={context}
                            layout={{
                                hiddenKeys,
                                hostsDmBlocks: !isTemplate && !!dm,
                            }}
                        />
                    </div>
                )}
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
