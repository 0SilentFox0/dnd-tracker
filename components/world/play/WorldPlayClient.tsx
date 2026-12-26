'use client';

import { useTranslations } from 'next-intl';
import { Map as MapIcon } from 'lucide-react';

import { EmptyState, QueryState } from '@/components/common/states';
import { HudPage, HudPageHeader } from '@/components/hud/page';
import { OnboardingHint } from '@/components/onboarding/OnboardingHint';
import { WorldPlayScene } from '@/components/world/play/WorldPlayScene';
import { useUiLayoutSync } from '@/lib/hooks/battle-interface';
import { useWorldPlayView } from '@/lib/hooks/world';
import { KeptStateContext, useKeptStore } from '@/lib/hooks/world';
import { showChannelName } from '@/lib/pusher/channels';

export function WorldPlayClient({
    campaignId,
    campaignName,
    mapId,
    markerId,
}: {
    campaignId: string;
    campaignName: string;
    mapId: string | null;
    markerId?: string;
}) {
    const state = useWorldPlayView(campaignId, mapId, markerId);

    const t = useTranslations('world');

    useUiLayoutSync(campaignId, showChannelName(campaignId));

    const kept = useKeptStore();

    if (!mapId) {
        return (
            <HudPage>
                <HudPageHeader title={t('title')} subtitle={campaignName} />
                <EmptyState
                    icon={MapIcon}
                    title={t('play.emptyTitle')}
                    description={t('play.emptyDescription')}
                />
            </HudPage>
        );
    }

    return (
        <HudPage width="wide" className="world-game-page">
            <OnboardingHint id="player.world" />
            <KeptStateContext value={kept}>
                <QueryState query={state.play.view}>
                    {(view) => (
                        <WorldPlayScene
                            campaignId={campaignId}
                            view={view}
                            state={state}
                        />
                    )}
                </QueryState>
            </KeptStateContext>
        </HudPage>
    );
}
