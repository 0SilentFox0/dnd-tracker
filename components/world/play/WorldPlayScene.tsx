'use client';

import { useTranslations } from 'next-intl';

import { InHudHost } from '@/components/common/hud-grid/InHudHost';
import { HudButton } from '@/components/hud';
import { TrailBubble } from '@/components/world/nav/TrailBubble';
import { WorldNotesPanel } from '@/components/world/notes/WorldNotesPanel';
import { PlayDialogs } from '@/components/world/play/PlayDialogs';
import { PlayerMarkerBubble } from '@/components/world/play/PlayerMarkerBubble';
import { PlayMapStage } from '@/components/world/play/PlayMapStage';
import type { WorldPlayView } from '@/lib/hooks/world';
import { useWorldHudGrid } from '@/lib/hooks/world';
import { applyLayerStyle } from '@/lib/utils/world/marker-style';
import type { WorldView } from '@/types/campaign/world';

interface WorldPlaySceneProps {
    campaignId: string;
    view: WorldView;
    state: WorldPlayView;
}

export function WorldPlayScene({
    campaignId,
    view,
    state,
}: WorldPlaySceneProps) {
    const { play, trail, isDesktop } = state;

    const t = useTranslations('world');

    const marker = play.selectedMarker;

    const hud = useWorldHudGrid({
        campaignId,
        viewer: 'player',
        active: isDesktop,
        open: {
            lists: false,
            work: marker && play.details.open ? 'details' : null,
            filters: play.layers.items.length > 0 || trail.trails.length > 0,
        },
    });

    const bubble =
        marker && !play.details.open ? (
            <PlayerMarkerBubble
                key={marker.id}
                campaignId={campaignId}
                marker={applyLayerStyle([marker], play.layers.items)[0]}
                embedded={!isDesktop}
                actions={{
                    onMore: play.openDetails,
                    onOpenMap: play.card.canOpenChild
                        ? () => play.openChild(marker.id)
                        : undefined,
                    onClose: () => play.select(null),
                }}
            />
        ) : null;

    const trailBubble = trail.selected ? (
        <TrailBubble
            selected={trail.selected}
            embedded={!isDesktop}
            onClose={trail.clear}
        />
    ) : null;

    const notes = marker ? (
        <WorldNotesPanel
            campaignId={campaignId}
            mapId={view.map.id}
            marker={marker}
            notes={view.notes}
            heroes={play.myHeroes}
        />
    ) : null;

    return (
        <>
            <div className="world-game-play-grid">
                <div className="world-game-play-column flex min-w-0 flex-col">
                    <PlayMapStage
                        view={view}
                        state={state}
                        hud={hud}
                        bubbles={{ marker: bubble, trail: trailBubble }}
                    >
                        {isDesktop && marker && play.details.open ? (
                            <InHudHost id="work">
                                <aside className="world-glass world-game-side-panel world-game-details p-3">
                                    <HudButton
                                        className="min-h-11"
                                        onClick={() => play.details.set(false)}
                                    >
                                        {t('editor.closePanel')}
                                    </HudButton>
                                    {notes}
                                </aside>
                            </InHudHost>
                        ) : null}
                    </PlayMapStage>
                </div>
            </div>
            <PlayDialogs
                campaignId={campaignId}
                view={view}
                state={state}
                nodes={{ marker: bubble, trail: trailBubble, notes }}
            />
        </>
    );
}
