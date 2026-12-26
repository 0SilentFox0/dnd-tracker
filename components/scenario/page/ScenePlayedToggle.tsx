'use client';

import { useTranslations } from 'next-intl';
import { Check } from 'lucide-react';

import { HudButton } from '@/components/hud';
import { useScenarioPageActions } from '@/lib/hooks/scenario';
import type { ScenarioPage } from '@/types/campaign/scenario';

export function ScenePlayedToggle({
    campaignId,
    page,
}: {
    campaignId: string;
    page: ScenarioPage;
}) {
    const t = useTranslations('scenario.pageBody');

    const td = useTranslations('scenarioDesk');

    const actions = useScenarioPageActions(campaignId);

    const played = page.status === 'played';

    return (
        <HudButton
            type="button"
            className="sd-mchip"
            aria-pressed={played}
            title={t('scenePlayedHint')}
            disabled={actions.isPending}
            onClick={() =>
                void actions
                    .updateMeta(page.id, { status: played ? 'ready' : 'played' })
                    .catch(() => {})
            }
        >
            <Check className="size-4" aria-hidden />
            {played ? td('sections.done') : td('sections.mark')}
        </HudButton>
    );
}
