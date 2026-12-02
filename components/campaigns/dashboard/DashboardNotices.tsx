import { Info } from 'lucide-react';

import { CreditsText } from '@/components/campaigns/templates/CreditsText';
import { PublishTemplateButton } from '@/components/campaigns/templates/PublishTemplateButton';
import { SourceSyncButton } from '@/components/campaigns/templates/SourceSyncButton';
import { HudPanel } from '@/components/hud/page';
import type { Translator } from '@/lib/i18n/translator';

export function DashboardNotices({
    campaignId,
    campaign,
    state,
    t,
}: {
    campaignId: string;
    campaign: {
        credits: string | null;
        createdFromId: string | null;
        baseSourceId: string | null;
    };
    state: { isDM: boolean; isDemo: boolean; isTemplate: boolean };
    t: Translator;
}) {
    return (
        <>
            {state.isTemplate && (
                <HudPanel className="flex flex-wrap items-start gap-2 border-hud-line">
                    <Info className="mt-0.5 size-4 shrink-0 text-hud-muted" />
                    <p className="min-w-0 flex-1 text-sm text-hud-bone">
                        {t('page.templateNotice')}
                    </p>
                    {campaign.credits && (
                        <CreditsText
                            credits={campaign.credits}
                            className="basis-full"
                        />
                    )}
                    {state.isDM && (
                        <div className="ml-auto flex flex-wrap gap-2">
                            {campaign.createdFromId && (
                                <SourceSyncButton
                                    campaignId={campaignId}
                                    isTemplate
                                />
                            )}
                            {!campaign.baseSourceId && (
                                <PublishTemplateButton
                                    campaignId={campaignId}
                                />
                            )}
                        </div>
                    )}
                </HudPanel>
            )}

            {state.isDemo && (
                <HudPanel
                    className="border-hud-line"
                    data-tour="dashboard.notice"
                >
                    <p className="text-sm text-hud-bone">
                        {t('page.demoNotice')}
                    </p>
                </HudPanel>
            )}
        </>
    );
}
