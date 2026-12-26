'use client';

import { useCallback, useMemo, useState } from 'react';

import { useMapFocus } from './useMapFocus';
import { useMapFullscreen } from './useMapFullscreen';
import { useMapNavigate } from './useMapNavigate';
import { useWorldView } from './useWorldView';

import { useEscape } from '@/lib/hooks/common';
import { useLayerVisibility } from '@/lib/hooks/world/layers/useLayerVisibility';
import { useOpenMarkerDetails } from '@/lib/hooks/world/markers/useOpenMarkerDetails';
import { isTyping } from '@/lib/utils/common/is-typing';
import { escapeStep } from '@/lib/utils/world/escape-step';
import { markerAnchor } from '@/lib/utils/world/geometry';
import { applyLayerStyle } from '@/lib/utils/world/marker-style';
import type {
    MapFocus,
    WorldHero,
    WorldMarker,
    WorldViewLayer,
} from '@/types/campaign/world';

const NO_LAYERS: WorldViewLayer[] = [];

const NO_MARKERS: WorldMarker[] = [];

export function useWorldPlay(
    campaignId: string,
    mapId: string | null,
    markerId?: string
) {
    const navigate = useMapNavigate('push');

    const view = useWorldView(campaignId, { mapId });

    const layerItems = view.data?.layers ?? NO_LAYERS;

    const layerIds = useMemo(() => layerItems.map((l) => l.id), [layerItems]);

    const { hidden, toggle } = useLayerVisibility(layerIds);

    const [selectedId, select] = useState<string | null>(markerId ?? null);

    const { focus, focusPoint } = useMapFocus(mapId);

    const linkedFocus = useMemo<MapFocus | undefined>(() => {
        const marker = view.data?.markers.find((item) => item.id === markerId);

        return marker ? { point: markerAnchor(marker), seq: 0 } : undefined;
    }, [view.data?.markers, markerId]);

    const focusHero = useCallback(
        (hero: WorldHero) => focusPoint({ x: hero.x, y: hero.y }),
        [focusPoint]
    );

    const [detailsOpen, setDetailsOpen] = useState(false);

    const [treeOpen, setTreeOpen] = useState(false);

    const selectMarker = useCallback((id: string | null) => {
        select(id);
        setDetailsOpen(false);
    }, []);

    const hasSelection = selectedId !== null;

    const fullscreen = useMapFullscreen();

    const { full, exit } = fullscreen;

    useEscape(
        true,
        (e) => {
            if (
                isTyping(e.target) ||
                (e.target instanceof Element &&
                    e.target.closest('[role=dialog]'))
            )
                return;

            const step = escapeStep({
                details: detailsOpen,
                full,
                selection: hasSelection,
            });

            if (step === null) return;

            if (step === 'details') setDetailsOpen(false);
            else if (step === 'fullscreen') exit();
            else select(null);

            e.preventDefault();
        },
        { target: 'window', preventDefault: false }
    );

    const pickPlace = useCallback(
        (id: string) => {
            const m = view.data?.markers.find((x) => x.id === id);

            if (!m) return;

            selectMarker(id);
            focusPoint(markerAnchor(m));
        },
        [view.data, selectMarker, focusPoint]
    );

    const openMap = useCallback(
        (id: string) => {
            selectMarker(null);
            setTreeOpen(false);
            navigate(id);
        },
        [navigate, selectMarker]
    );

    const selectedMarker =
        view.data?.markers.find((m) => m.id === selectedId) ?? null;

    const visibleChild = (m: { childMapId: string | null }) =>
        m.childMapId && view.data?.maps.some((x) => x.id === m.childMapId)
            ? m.childMapId
            : null;

    const openDetails = useOpenMarkerDetails({
        marker: selectedMarker,
        exitFullscreen: exit,
        focusPoint,
        setDetailsOpen,
    });

    const openChild = (id: string) => {
        const m = view.data?.markers.find((x) => x.id === id);

        const child = m && visibleChild(m);

        if (child) openMap(child);
    };

    const styledMarkers = useMemo(
        () => applyLayerStyle(view.data?.markers ?? NO_MARKERS, layerItems),
        [view.data?.markers, layerItems]
    );

    return {
        view,
        styledMarkers,
        layers: {
            items: layerItems,
            hidden,
            toggle,
            showUnlayered: !!view.data?.markers.some((m) => !m.layerId),
        },
        selectedMarker,
        card: {
            point: selectedMarker ? markerAnchor(selectedMarker) : null,
            canOpenChild: !!selectedMarker && !!visibleChild(selectedMarker),
        },
        openChild,
        handlers: {
            onMarkerClick: selectMarker,
            onMarkerDoubleClick: openChild,
            onMapClick: () => selectMarker(null),
        },
        select: selectMarker,
        pickPlace,
        details: { open: detailsOpen, set: setDetailsOpen },
        openDetails,
        fullscreen,
        tree: { open: treeOpen, set: setTreeOpen },
        focus: focus ?? linkedFocus,
        focusHero,
        openMap,
        myHeroes: view.data?.heroes.filter((h) => h.own) ?? [],
    };
}
