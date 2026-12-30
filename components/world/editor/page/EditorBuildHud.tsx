'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Route } from 'lucide-react';

import { DmLocationPage } from '../DmLocationPage';
import type { EditorHud, EditorPage } from './types';

import { InHudHost } from '@/components/common/hud-grid/InHudHost';
import { HudButton } from '@/components/hud';
import {
    WorldJourneyHud,
    WorldMapLegend,
} from '@/components/world/nav/WorldJourneyHud';
import { applyLayerStyle } from '@/lib/utils/world/marker-style';
import { parentMapOf } from '@/lib/utils/world/parent-map';
import type { WorldMapDetail } from '@/types/campaign/world';

export function EditorBuildHud({
    page,
    d,
    hud,
}: {
    page: EditorPage;
    d: WorldMapDetail;
    hud: EditorHud;
}) {
    const t = useTranslations('world');

    const [pictureFor, setPictureFor] = useState<string | null>(null);

    const { editor, isDesktop, travelPanel } = page;

    const { tool } = editor.tools.drawing;

    const { layers, handlers, actions, selected, enemy } = editor;

    const travelLabel = t('travel.kinds.travel');

    const pictured = d.markers.find((m) => m.id === pictureFor);

    // a selected pin has a page of its own, and two drafts of one place would conflict
    if (pictureFor && (selected.id || enemy.selected || !pictured))
        setPictureFor(null);

    return (
        <>
            {(tool === 'select' || tool === 'move') && !hud.listsShown && (
                <InHudHost id="places">
                    <WorldJourneyHud
                        places={{
                            markers: applyLayerStyle(d.markers, layers.items),
                            maps: editor.data.maps.data ?? [],
                            hidden: layers.visibility.hidden,
                            selectedId: selected.id,
                            parent: parentMapOf(d.map, editor.data.maps.data ?? []),
                        }}
                        sections={
                            !isDesktop && tool === 'move' ? (
                                <HudButton
                                    className="world-journey-icon"
                                    aria-label={travelLabel}
                                    title={travelLabel}
                                    onClick={() => travelPanel.set((open) => !open)}
                                    aria-expanded={travelPanel.open}
                                >
                                    <Route aria-hidden className="size-4" />
                                </HudButton>
                            ) : null
                        }
                        actions={{
                            pickMarker: (id) => {
                                handlers.onMarkerClick(id);
                                actions.focusMarker(id);
                            },
                            openMap: actions.openMap,
                            addPicture: (id) => {
                                selected.close();
                                setPictureFor(id);
                            },
                            openTree: () => {
                                editor.view.fullscreen.exit();
                                hud.lists.tree.set(true);
                            },
                        }}
                    />
                </InHudHost>
            )}
            {pictured && (
                <DmLocationPage
                    marker={pictured}
                    open
                    onOpenChange={(open) => {
                        if (!open) setPictureFor(null);
                    }}
                />
            )}
            <InHudHost id="legend" copy={<WorldMapLegend fog={false} />}>
                <WorldMapLegend fog={false} />
            </InHudHost>
        </>
    );
}
