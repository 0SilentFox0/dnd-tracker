'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { InHudHost } from '@/components/common/hud-grid/InHudHost';
import { WorldHud } from '@/components/world/hud/WorldHud';
import { WorldMapView } from '@/components/world/map/WorldMapView';
import { WorldCrumbs } from '@/components/world/nav/WorldCrumbs';
import {
    WorldMapLegend,
    WorldSceneHeading,
} from '@/components/world/nav/WorldJourneyHud';
import { PlayFilters } from '@/components/world/play/PlayFilters';
import { PlayPlaces } from '@/components/world/play/PlayPlaces';
import type { useWorldHudGrid,WorldPlayView } from '@/lib/hooks/world';
import { pickCard } from '@/lib/utils/world/pick-card';
import { viewToMapProps } from '@/lib/utils/world/visibility/view-props';
import type { WorldView } from '@/types/campaign/world';

interface PlayMapStageProps {
    view: WorldView;
    state: WorldPlayView;
    bubbles: { marker: ReactNode; trail: ReactNode };
    hud: ReturnType<typeof useWorldHudGrid>;
    /** Side panel: inside the layer that goes full screen, or it would cover it */
    children?: ReactNode;
}

export function PlayMapStage({
    view,
    state,
    bubbles,
    hud,
    children,
}: PlayMapStageProps) {
    const { play, trail, isDesktop, journal } = state;

    const t = useTranslations('world');

    const props = viewToMapProps(view);

    const marker = play.selectedMarker;

    const { areaRef, probeRef, grid } = hud;

    const crumbs = {
        maps: view.maps,
        mapId: view.map.id,
        onOpen: play.openMap,
    };

    return (
        <div
            ref={areaRef}
            className={
                play.fullscreen.full
                    ? 'fixed inset-0 z-50 h-dvh bg-black'
                    : 'world-game-viewport relative'
            }
            role={play.fullscreen.full ? 'region' : undefined}
            aria-label={play.fullscreen.full ? t('zoom.fullscreen') : undefined}
            data-tour="world.map"
        >
            <WorldHud grid={grid} probeRef={probeRef} onDemandClose={() => play.details.set(false)}>
                <PlayFilters play={play} trail={trail} />
                <InHudHost
                    id="crumbs"
                    copy={
                        <WorldSceneHeading copy>
                            <WorldCrumbs {...crumbs} />
                        </WorldSceneHeading>
                    }
                >
                    <WorldSceneHeading>
                        <span data-tour="world.crumbs">
                            <WorldCrumbs {...crumbs} />
                        </span>
                    </WorldSceneHeading>
                </InHudHost>
                <PlayPlaces
                    view={view}
                    play={play}
                    onJournal={() => journal.set(true)}
                />
                <InHudHost
                    id="legend"
                    copy={<WorldMapLegend fog={view.fog} />}
                >
                    <WorldMapLegend fog={view.fog} />
                </InHudHost>
                <WorldMapView
                    key={view.map.id}
                    detail={props.detail}
                    units={{ heroes: props.heroes }}
                    trails={{
                        trails: trail.trails,
                        sessions: trail.sessions,
                        visible: trail.visible,
                        selectedEntryId: trail.selected?.entryId,
                        onSelect: trail.select,
                    }}
                    fog={props.fog}
                    layers={play.layers}
                    focus={play.focus}
                    className="rounded-none border-0"
                    selectedId={marker?.id}
                    compact={!isDesktop}
                    handlers={play.handlers}
                    slots={{
                        mode: 'own',
                        fullscreen: play.fullscreen,
                        card: pickCard({
                            isDesktop,
                            trail:
                                bubbles.trail && trail.selected
                                    ? {
                                          node: trail.selected.node,
                                          content: bubbles.trail,
                                      }
                                    : null,
                            marker: {
                                point: play.card.point,
                                content: bubbles.marker,
                            },
                        }),
                    }}
                />
                {children}
            </WorldHud>
        </div>
    );
}
