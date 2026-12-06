'use client';

import type { EditorPage } from './types';

import { LayerLegend } from '@/components/world/nav/LayerLegend';
import { TrailLegend } from '@/components/world/nav/TrailLegend';

/** Layer and trail filter chips for the toolbar popover; null when the map has nothing to filter. */
export function editorFilters(page: EditorPage) {
    const { editor, trail } = page;

    const { eyes } = editor.tools;

    const { layers } = editor;

    const legendLayers = eyes.asHeroId
        ? eyes.layers
        : {
              items: layers.items,
              hidden: layers.visibility.hidden,
              toggle: layers.visibility.toggle,
              showUnlayered: layers.showUnlayered,
          };

    const showTrailLegend = !eyes.asHeroId && trail.trails.length > 0;

    if (legendLayers.items.length === 0 && !showTrailLegend) return null;

    return (
        <div className="world-map-filter-sheet">
            <LayerLegend
                layers={legendLayers.items}
                hidden={legendLayers.hidden}
                onToggle={legendLayers.toggle}
                showUnlayered={legendLayers.showUnlayered}
            />
            {showTrailLegend && (
                <TrailLegend
                    trails={trail.trails}
                    sessions={trail.sessions}
                    visible={trail.visible}
                    onToggle={trail.toggle}
                />
            )}
        </div>
    );
}
