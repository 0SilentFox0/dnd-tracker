import type { ReactNode } from 'react';

import { CampaignWorldPreview } from './CampaignWorldPreview';
import { DashboardGroups } from './DashboardGroups';
import { DashboardMembersPanel } from './DashboardMembersPanel';
import { DmPartyCard } from './DmPartyCard';
import { DmSideColumn } from './DmSideColumn';
import { PlayerHeroSection } from './PlayerHeroSection';
import { PlayerSideColumn } from './PlayerSideColumn';

import { DemoTourMenu } from '@/components/onboarding/DemoTourMenu';
import { OnboardingChecklist } from '@/components/onboarding/OnboardingChecklist';
import {
    type DashboardContext,
    dashboardHiddenKeys,
} from '@/lib/constants/campaign/dashboard';
import { onboardingKeys } from '@/lib/hooks/onboarding';
import type { Translator } from '@/lib/i18n/translate/translator';
import { PrefetchedQuery } from '@/lib/providers/prefetched-query';
import type { SystemSelection } from '@/lib/utils/rules/systems/catalog';
import type { DashboardPageData } from '@/types/campaign/campaigns';

function ChecklistRow({
    campaignId,
    data,
}: {
    campaignId: string;
    data: DashboardPageData['onboarding'];
}) {
    return (
        <div className="min-w-0 lg:col-span-12">
            <PrefetchedQuery
                queryKey={onboardingKeys.campaign(campaignId)}
                data={data}
            >
                <OnboardingChecklist campaignId={campaignId} />
            </PrefetchedQuery>
        </div>
    );
}

export function DashboardGrid({
    campaignId,
    data,
    demoCopy,
    context,
    system,
    quests,
    t,
}: {
    campaignId: string;
    data: DashboardPageData;
    demoCopy: boolean;
    context: DashboardContext;
    system: SystemSelection;
    quests: ReactNode;
    t: Translator;
}) {
    const { campaign, isDM, isTemplate, hasMembership, player } = data;

    const dm = data.showDmBlocks ? data.dm : null;

    const checklist = hasMembership && (
        <ChecklistRow campaignId={campaignId} data={data.onboarding} />
    );

    return (
        <div className="grid min-w-0 grid-cols-1 items-stretch gap-4 lg:grid-cols-12">
            {demoCopy && checklist}

            <div
                className={`min-w-0 [&>*]:h-full ${isTemplate ? 'lg:col-span-12' : 'lg:col-span-8'}`}
            >
                {dm && (
                    <DmPartyCard
                        campaignId={campaignId}
                        party={dm.party}
                        canCreate
                    />
                )}
                {player && (
                    <PlayerHeroSection
                        campaignId={campaignId}
                        data={player}
                        system={system}
                    />
                )}
            </div>

            {dm && (
                <DmSideColumn
                    campaignId={campaignId}
                    data={dm}
                    quests={quests}
                />
            )}

            {player && !isTemplate && (
                <PlayerSideColumn
                    campaignId={campaignId}
                    worldMap={player.worldMap}
                    quests={quests}
                />
            )}

            {dm && (
                <div className="min-w-0 lg:col-span-6 [&>*]:h-full">
                    <CampaignWorldPreview
                        href={`/campaigns/${campaignId}/dm/world`}
                        worldMap={dm.worldMap}
                    />
                </div>
            )}

            {demoCopy && (
                <div className="min-w-0 lg:col-span-12">
                    <DemoTourMenu />
                </div>
            )}

            {isDM && hasMembership && !demoCopy && (
                <DashboardMembersPanel
                    campaignId={campaignId}
                    campaign={campaign}
                    state={{ isDM, isTemplate }}
                    userId={data.user.id}
                    narrow={!!dm}
                    t={t}
                />
            )}

            {!demoCopy && checklist}

            {isDM && (
                <div className="min-w-0 lg:col-span-12">
                    <DashboardGroups
                        campaignId={campaignId}
                        pendingDrafts={dm?.pendingDrafts ?? 0}
                        context={context}
                        layout={{
                            hiddenKeys: dashboardHiddenKeys({
                                isDM,
                                hasWorld: !!player?.worldMap,
                                acquaintancesEnabled:
                                    campaign.acquaintancesEnabled,
                                demoCopy,
                            }),
                            hostsDmBlocks: !!dm,
                        }}
                    />
                </div>
            )}
        </div>
    );
}
