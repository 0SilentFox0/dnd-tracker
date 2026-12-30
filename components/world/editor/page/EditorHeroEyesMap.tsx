'use client';

import { useTranslations } from 'next-intl';

import type { EditorHud, EditorPage } from './types';

import { InHudHost } from '@/components/common/hud-grid/InHudHost';
import { QueryState } from '@/components/common/states';
import { WorldMapView } from '@/components/world/map/WorldMapView';
import {
    WorldJourneyHud,
    WorldMapLegend,
} from '@/components/world/nav/WorldJourneyHud';
import { applyLayerStyle } from '@/lib/utils/world/marker-style';
import { parentMapOf } from '@/lib/utils/world/parent-map';
import { viewToMapProps } from '@/lib/utils/world/visibility/view-props';

export function EditorHeroEyesMap({
    page,
    hud,
}: {
    page: EditorPage;
    hud: EditorHud;
}) {
    const t = useTranslations('world');

    const { editor, isDesktop } = page;

    const { eyes } = editor.tools;

    const { fullscreen } = editor.view;

    const fsSlot = { full: fullscreen.full, toggle: fullscreen.toggle };

    return (
        <QueryState query={eyes.view}>
            {(v) => {
                const p = viewToMapProps(v);

                return (
                    <>
                        {!hud.listsShown && (
                            <InHudHost id="places">
                                <WorldJourneyHud
                                    places={{
                                        markers: applyLayerStyle(
                                            v.markers,
                                            eyes.layers.items
                                        ),
                                        maps: v.maps,
                                        hidden: eyes.layers.hidden,
                                        parent: parentMapOf(v.map, v.maps),
                                    }}
                                    actions={{
                                        pickMarker: editor.actions.focusMarker,
                                        openMap: editor.actions.openMap,
                                        openTree: () => {
                                            fullscreen.exit();
                                            hud.lists.tree.set(true);
                                        },
                                    }}
                                />
                            </InHudHost>
                        )}
                        <InHudHost
                            id="legend"
                            copy={<WorldMapLegend fog={v.fog} />}
                        >
                            <WorldMapLegend fog={v.fog} />
                        </InHudHost>
                        <WorldMapView
                            key={`${v.map.id}:${eyes.asHeroId}`}
                            detail={p.detail}
                            units={{ heroes: p.heroes }}
                            fog={p.fog}
                            focus={editor.view.focus}
                            layers={eyes.layers}
                            compact={!isDesktop}
                            className="rounded-none border-0"
                            slots={{
                                mode: 'own',
                                fullscreen: fsSlot,
                                hint: (
                                    <p
                                        role="status"
                                        className="pointer-events-none rounded-lg border border-hud-line bg-hud-panel px-3 py-1.5 text-sm text-hud-ink"
                                    >
                                        {t('eyes.player')}
                                    </p>
                                ),
                            }}
                        />
                    </>
                );
            }}
        </QueryState>
    );
}
