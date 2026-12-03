'use client';

import { CursorHint } from './CursorHint';
import type { WorldMapViewProps } from './types';
import { ZoomControls } from './ZoomControls';

import type { HintPointer, useWorldMapGeometry } from '@/lib/hooks/world';

interface MapOverlayProps {
    geometry: ReturnType<typeof useWorldMapGeometry>;
    slots?: WorldMapViewProps['slots'];
    pointer?: HintPointer | null;
}

export function MapOverlay({ geometry, slots, pointer }: MapOverlayProps) {
    const { hint, fullscreen, mode } = slots ?? {};

    const { viewport, minZoom } = geometry;

    return (
        <>
            {hint && pointer ? (
                <CursorHint pointer={pointer}>{hint}</CursorHint>
            ) : null}
            <ZoomControls
                zoom={{ value: viewport.zoom, min: minZoom }}
                actions={{ zoomBy: viewport.zoomBy, reset: viewport.reset }}
                cover={!!mode}
                fullscreen={fullscreen}
            />
        </>
    );
}
