'use client';

import { CursorHint } from './view/CursorHint';
import { MapBackdrop } from './view/MapBackdrop';
import { MapScene } from './view/MapScene';
import type { WorldMapViewProps } from './view/types';
import { buildVertexEdit } from './view/vertex-edit';
import { buildMapLayout, WorldMapProvider } from './view/WorldMapContext';
import { ZoomControls } from './view/ZoomControls';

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

    const { hint, fullscreen, mode } = slots ?? {};

    const geometry = useWorldMapGeometry({
        aspect: map.width / map.height,
        cover: !!mode,
        mode,
        snap,
        focus,
    });

    const { outerRef, size, box, minZoom, viewport } = geometry;

    const { zoom, containerRef, reset, zoomBy } = viewport;

    const gestures = useWorldMapGestures({
        geometry,
        tool,
        draft,
        mode,
        hasHint: !!hint,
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

    const ready = size.width > 0;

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
            {ready ? (
                <MapBackdrop src={map.imageUrl} sizes={layout.sizes} />
            ) : null}
            <div ref={outerRef} className="absolute inset-0">
                {/* container is always mounted so useViewport can attach its wheel listener on the first commit */}
                <div
                    ref={containerRef}
                    data-testid="world-map-box"
                    className="atlas-sheet absolute overflow-hidden"
                    style={{
                        left: box.left,
                        top: box.top,
                        width: box.width,
                        height: box.height,
                        touchAction: 'none',
                    }}
                    {...gestures.sheet}
                >
                    <WorldMapProvider value={layout}>
                        {ready ? (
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
                    </WorldMapProvider>
                </div>
            </div>
            {hint && gestures.pointer ? (
                <CursorHint pointer={gestures.pointer}>{hint}</CursorHint>
            ) : null}
            <ZoomControls
                zoom={{ value: zoom, min: minZoom }}
                actions={{ zoomBy, reset }}
                cover={!!mode}
                fullscreen={fullscreen}
            />
        </div>
    );
}
