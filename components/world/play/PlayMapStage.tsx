'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { BookOpen } from 'lucide-react';

import { InHudHost } from '@/components/common/hud-grid/InHudHost';
import { HudButton } from '@/components/hud';
import { WorldHud } from '@/components/world/hud/WorldHud';
import { WorldMapView } from '@/components/world/map/WorldMapView';
import { LayerLegend } from '@/components/world/nav/LayerLegend';
import { TrailLegend } from '@/components/world/nav/TrailLegend';
import { WorldCrumbs } from '@/components/world/nav/WorldCrumbs';
import { WorldFilterLegend } from '@/components/world/nav/WorldFilterLegend';
import {
    WorldJourneyHud,
    WorldMapLegend,
    WorldSceneHeading,
} from '@/components/world/nav/WorldJourneyHud';
import type { WorldPlayView } from '@/lib/hooks/world';
import type { useWorldHudGrid } from '@/lib/hooks/world';
import { parentMapOf } from '@/lib/utils/world/parent-map';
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
                {(play.layers.items.length > 0 || trail.trails.length > 0) && (
                    <InHudHost id="filters">
                        <WorldFilterLegend>
                            <LayerLegend
                                layers={play.layers.items}
                                hidden={play.layers.hidden}
                                onToggle={play.layers.toggle}
                                showUnlayered={play.layers.showUnlayered}
                            />
                            <TrailLegend
                                trails={trail.trails}
                                sessions={trail.sessions}
                                visible={trail.visible}
                                onToggle={trail.toggle}
                            />
                        </WorldFilterLegend>
                    </InHudHost>
                )}
                <InHudHost id="crumbs">
                    <WorldSceneHeading>
                        <span data-tour="world.crumbs">
                            <WorldCrumbs
                                maps={view.maps}
                                mapId={view.map.id}
                                onOpen={play.openMap}
                            />
                        </span>
                    </WorldSceneHeading>
                </InHudHost>
                <InHudHost id="places">
                    <WorldJourneyHud
                        places={{
                            markers: play.styledMarkers,
                            maps: view.maps,
                            hidden: play.layers.hidden,
                            selectedId: marker?.id,
                            parent: parentMapOf(view.map, view.maps),
                        }}
                        actions={{
                            pickMarker: play.pickPlace,
                            openMap: play.openMap,
                            openTree: () => play.tree.set(true),
                        }}
                        sections={
                            <HudButton
                                data-tour="world.journal-open"
                                className="world-journey-icon"
                                aria-label={t('play.journal')}
                                title={t('play.journal')}
                                onClick={() => journal.set(true)}
                            >
                                <BookOpen aria-hidden className="size-4 shrink-0" />
                            </HudButton>
                        }
                    />
                </InHudHost>
                <InHudHost id="legend">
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
