'use client';

import { useMemo } from 'react';

import { NO_LAYER_KEY } from '@/lib/constants/campaign/world';
import type { WorldTool } from '@/lib/hooks/world/useMapDrawing';
import { applyLayerStyle } from '@/lib/utils/world/marker-style';
import type {
    Polygon,
    WorldMarker,
    WorldViewLayer,
} from '@/types/campaign/world';

interface Options {
    markers: WorldMarker[];
    layers?: {
        items: WorldViewLayer[];
        hidden: ReadonlySet<string>;
        edit?: { layerId: string | null };
    };
    preview: { id: string; polygon: Polygon } | null;
    tool: WorldTool;
    selectedId?: string | null;
    canEditVertices: boolean;
}

export function useWorldMapMarkers({
    markers,
    layers,
    preview,
    tool,
    selectedId,
    canEditVertices,
}: Options) {
    const layerHidden = layers?.hidden;

    const styled = useMemo(
        () => applyLayerStyle(markers, layers?.items ?? []),
        [markers, layers?.items]
    );

    const visibleMarkers = layerHidden?.size
        ? styled.filter((m) => !layerHidden.has(m.layerId ?? NO_LAYER_KEY))
        : styled;

    const shownMarkers = preview
        ? visibleMarkers.map((m) =>
              m.id === preview.id ? { ...m, polygon: preview.polygon } : m
          )
        : visibleMarkers;

    const editingZone =
        tool === 'select' && canEditVertices
            ? shownMarkers.find(
                  (m) => m.id === selectedId && m.kind === 'zone' && m.polygon
              )
            : undefined;

    const editingLayer =
        tool === 'select' && layers?.edit?.layerId
            ? layers.items.find((l) => l.id === layers.edit?.layerId)
            : undefined;

    return { visibleMarkers, shownMarkers, editingZone, editingLayer };
}
