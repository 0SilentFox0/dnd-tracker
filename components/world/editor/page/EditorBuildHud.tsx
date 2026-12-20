'use client';

import { useTranslations } from 'next-intl';
import { Route } from 'lucide-react';

import type { EditorPage } from './types';

import { HudButton } from '@/components/hud';
import {
    WorldJourneyHud,
    WorldMapLegend,
} from '@/components/world/nav/WorldJourneyHud';
import { applyLayerStyle } from '@/lib/utils/world/marker-style';
import { parentMapOf } from '@/lib/utils/world/parent-map';
import type { WorldMapDetail } from '@/types/world';

export function EditorBuildHud({
    page,
    d,
}: {
    page: EditorPage;
    d: WorldMapDetail;
}) {
    const t = useTranslations('world');

    const { editor, isDesktop, travelPanel } = page;

    const { tool } = editor.tools.drawing;

    const { layers, handlers, actions, selected } = editor;

    const travelLabel = t('travel.kinds.travel');

    return (
        <>
            {(tool === 'select' || tool === 'move') && (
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
                        openTree: () => {
                            editor.view.fullscreen.exit();
                            editor.dialogs.tree.set(true);
                        },
                    }}
                />
            )}
            <WorldMapLegend fog={false} />
        </>
    );
}
