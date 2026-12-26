import Link from 'next/link';

import { CampaignSummaryPanel } from './CampaignSummaryPanel';

import { CampaignCover } from '@/components/campaigns/CampaignCover';
import { CampaignSettingsButton } from '@/components/campaigns/settings/CampaignSettingsButton';
import { HudPanel } from '@/components/hud/page';
import { GameSessionButton } from '@/components/sessions/GameSessionButton';
import { GameSessionPill } from '@/components/sessions/GameSessionPill';
import { PlayerCallButton } from '@/components/sessions/PlayerCallButton';
import { Button } from '@/components/ui/button';
import type { Translator } from '@/lib/i18n/translate/translator';
import type { CampaignSettings } from '@/types/campaign/campaigns';

interface HeroCampaign extends CampaignSettings {
    createdFromId: string | null;
    credits: string | null;
    inviteCode: string | null;
    members: unknown[];
}

export function DashboardHero({
    campaignId,
    campaign,
    heroItems,
    state,
    ruleSystemKey,
    t,
    tGameTerms,
}: {
    campaignId: string;
    campaign: HeroCampaign;
    heroItems: { id: string; href: string; label: string }[];
    state: {
        isDM: boolean;
        isOwner: boolean;
        isTemplate: boolean;
        isDemoCopy: boolean;
    };
    ruleSystemKey: string;
    t: Translator;
    tGameTerms: Translator;
}) {
    const settings: CampaignSettings = {
        name: campaign.name,
        description: campaign.description,
        coverImage: campaign.coverImage,
        maxLevel: campaign.maxLevel,
        allowPlayerEdit: campaign.allowPlayerEdit,
        critChoiceByDm: campaign.critChoiceByDm,
        acquaintancesEnabled: campaign.acquaintancesEnabled,
        mapLibraryEnabled: campaign.mapLibraryEnabled,
        status: campaign.status,
    };

    const regular = !state.isTemplate && !state.isDemoCopy;

    const showSession = state.isDM && regular;

    const showPlayerCall = !state.isDM && regular;

    return (
        <>
            <HudPanel
                as="div"
                className="dashboard-hero hud-frame"
                data-tour="dashboard.header"
            >
                <div className="dashboard-hero-art" aria-hidden="true">
                    <CampaignCover
                        src={campaign.coverImage}
                        width={1800}
                        height={620}
                    />
                </div>
                {state.isDM && (
                    <div className="dashboard-hero-settings">
                        <CampaignSettingsButton
                            campaignId={campaignId}
                            campaign={settings}
                            meta={{
                                createdFromId: campaign.createdFromId ?? null,
                                isTemplate: state.isTemplate,
                                canDelete: state.isOwner,
                                credits: campaign.credits ?? null,
                            }}
                        />
                    </div>
                )}
                <div className="dashboard-hero-heading" data-ux-over-image>
                    <div className="dashboard-kicker-row">
                        <p className="dashboard-kicker">
                            {t('summary.title')} ·{' '}
                            {tGameTerms(`ruleSystem.${ruleSystemKey}`)}
                        </p>
                        {regular && (
                            <GameSessionPill campaignId={campaignId} />
                        )}
                    </div>
                    <h1>{campaign.name}</h1>
                    {campaign.description && (
                        <p className="dashboard-description">
                            {campaign.description}
                        </p>
                    )}
                </div>
                <CampaignSummaryPanel
                    campaignId={campaignId}
                    campaign={{
                        ...settings,
                        inviteCode:
                            state.isDM && !state.isTemplate
                                ? campaign.inviteCode
                                : null,
                    }}
                    isDM={state.isDM}
                    memberCount={t('page.members.count', {
                        count: campaign.members.length,
                    })}
                />
                {(heroItems.length > 0 || showSession || showPlayerCall) && (
                    <div className="dashboard-hero-actions">
                        {heroItems.map((item, index) => (
                            <Button
                                asChild
                                key={item.id}
                                variant="outline"
                                className={
                                    index === 0
                                        ? 'dashboard-primary'
                                        : undefined
                                }
                            >
                                <Link href={item.href}>{item.label}</Link>
                            </Button>
                        ))}
                        {showSession && (
                            <GameSessionButton campaignId={campaignId} />
                        )}
                        {showPlayerCall && <PlayerCallButton campaignId={campaignId} />}
                    </div>
                )}
            </HudPanel>
        </>
    );
}
