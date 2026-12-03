'use client';

import { MapBackdrop } from './view/MapBackdrop';
import { MapOverlay } from './view/MapOverlay';
import { MapScene } from './view/MapScene';
import { MapSheet } from './view/MapSheet';
import type { WorldMapViewProps } from './view/types';
import { buildVertexEdit } from './view/vertex-edit';
import { buildMapLayout } from './view/WorldMapContext';

import '../world-atlas.css';
import { useReducedMotion } from '@/lib/hooks/common';
import {
    useWorldMapGeometry,
    useWorldMapGestures,
    useWorldMapMarkers,
} from '@/lib/hooks/world';
import { cn } from '@/lib/utils';

export type { WorldMapViewProps } from './view/types';

export function WorldMapView({
    detail,
    selectedId,
    edit,
    handlers = {},
    fog,
    layers,
    units = {},
    trails,
    focus,
    slots,
    compact = false,
    className,
}: WorldMapViewProps) {
    const { map, markers } = detail;

    const { tool = 'select', draft, snap } = edit ?? {};

    const mode = slots?.mode;

    const geometry = useWorldMapGeometry({
        aspect: map.width / map.height,
        cover: !!mode,
        mode,
        snap,
        focus,
    });

    const { outerRef, size, box, viewport } = geometry;

    const gestures = useWorldMapGestures({
        geometry,
        tool,
        draft,
        mode,
        hasHint: !!slots?.hint,
        handlers,
    });

    const { visibleMarkers, shownMarkers, editingZone, editingLayer } =
        useWorldMapMarkers({
            markers,
            layers,
            preview: gestures.preview,
            tool,
            selectedId,
            canEditVertices: !!handlers.onVertexChange,
        });

    const vertex = buildVertexEdit({
        zone: editingZone,
        markers,
        onChange: handlers.onVertexChange,
        setPreview: gestures.setPreview,
    });

    const still = useReducedMotion();

    const layout = buildMapLayout({ map, geometry, mode, compact, tool });

    return (
        <div
            data-tool={tool}
            data-world-game={mode}
            data-still={still}
            role={mode ? 'region' : undefined}
            aria-label={mode ? map.name : undefined}
            tabIndex={mode ? 0 : undefined}
            className={cn(
                'atlas-map relative h-full w-full overflow-hidden rounded-xl border border-hud-rule',
                mode ? 'min-h-0' : 'min-h-[16rem]',
                className
            )}
            {...gestures.root}
        >
            {size.width > 0 ? (
                <MapBackdrop src={map.imageUrl} sizes={layout.sizes} />
            ) : null}
            <div ref={outerRef} className="absolute inset-0">
                {/* container is always mounted so useViewport can attach its wheel listener on the first commit */}
                <MapSheet
                    containerRef={viewport.containerRef}
                    box={box}
                    gestureProps={gestures.sheet}
                    layout={layout}
                >
                    {size.width > 0 ? (
                        <MapScene
                            props={{
                                selectedId,
                                layers,
                                fog,
                                units,
                                trails,
                                ...edit,
                                ...slots,
                                handlers,
                            }}
                            state={{
                                still,
                                visibleMarkers,
                                shownMarkers,
                                vertex,
                                editingLayer,
                                gestures,
                            }}
                        />
                    ) : null}
                </MapSheet>
            </div>
            <MapOverlay
                geometry={geometry}
                slots={slots}
                pointer={gestures.pointer}
            />
        </div>
    );
}
