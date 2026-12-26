'use client';

import { useTranslations } from 'next-intl';

import { AssistantPanels } from '@/components/ai/settings/AssistantPanels';
import { McpPanel } from '@/components/ai/settings/McpPanel';
import { RestApiPanel } from '@/components/ai/settings/RestApiPanel';
import { TokensPanel } from '@/components/ai/settings/TokensPanel';
import { HudPage, HudPageHeader } from '@/components/hud/page';
import { Disclosure } from '@/components/ui/disclosure';
import { API_TOKEN_SCOPES, CONTENT_SCOPES } from '@/lib/constants/platform/ai';

export function DmAiPageClient({
    campaignId,
    isTemplate,
}: {
    campaignId: string;
    isTemplate: boolean;
}) {
    const t = useTranslations('ai');

    return (
        <HudPage>
            <HudPageHeader
                title={isTemplate ? t('page.titleTemplate') : t('page.title')}
                subtitle={
                    isTemplate ? t('page.subtitleTemplate') : t('page.subtitle')
                }
            />
            <div className="space-y-4">
                {!isTemplate && <AssistantPanels campaignId={campaignId} />}
                <TokensPanel
                    campaignId={campaignId}
                    scopes={isTemplate ? CONTENT_SCOPES : API_TOKEN_SCOPES}
                />
                <Disclosure
                    headingLevel={2}
                    summary={
                        <span className="text-sm font-semibold text-hud-ink">
                            {t('page.developers')}
                        </span>
                    }
                    className="border-b-0"
                    contentClassName="mt-4 space-y-4"
                >
                    <RestApiPanel campaignId={campaignId} />
                    <McpPanel />
                </Disclosure>
            </div>
        </HudPage>
    );
}
