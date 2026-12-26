'use client';

import { MapBackdrop } from './view/MapBackdrop';
import { MapOverlay } from './view/MapOverlay';
import { MapScene } from './view/MapScene';
import { MapSheet } from './view/MapSheet';
import type { WorldMapViewProps } from './view/types';
import { buildVertexEdit } from './view/vertex-edit';
import { buildMapLayout } from './view/WorldMapContext';

import '../world-atlas.css';
import '../world-atlas-tools.css';
import '../world-atlas-panels.css';
import { useReducedMotion } from '@/lib/hooks/common';
import {
    useWorldMapGeometry,
    useWorldMapGestures,
    useWorldMapMarkers,
} from '@/lib/hooks/world';
import { cn } from '@/lib/utils';

export type { WorldMapViewProps } from './view/types';

const frameClass = (game: boolean, className: string | undefined) =>
    cn(
        'atlas-map relative h-full w-full overflow-hidden rounded-xl border border-hud-rule',
        game ? 'min-h-0' : 'min-h-[16rem]',
        className
    );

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

    const ready = size.width > 0;

    const layout = buildMapLayout({ map, geometry, mode, compact, tool });

    return (
        <div
            data-tool={tool}
            data-world-game={mode}
            data-still={still}
            role={mode ? 'region' : undefined}
            aria-label={mode ? map.name : undefined}
            tabIndex={mode ? 0 : undefined}
            className={frameClass(!!mode, className)}
            {...gestures.root}
        >
            {ready ? (
                <MapBackdrop
                    src={fog ? null : map.imageUrl}
                    sizes={layout.sizes}
                />
            ) : null}
            <div ref={outerRef} className="absolute inset-0">
                <MapSheet
                    containerRef={viewport.containerRef}
                    box={box}
                    gestureProps={gestures.sheet}
                    layout={layout}
                >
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
