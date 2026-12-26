'use client';

import { CursorHint } from './CursorHint';
import type { WorldMapViewProps } from './types';
import { ZoomControls } from './ZoomControls';

import { InHudHost } from '@/components/common/hud-grid/InHudHost';
import type { HintPointer, WorldMapGeometry } from '@/lib/hooks/world';

interface MapOverlayProps {
    geometry: WorldMapGeometry;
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
            <InHudHost id="zoom">
                <ZoomControls
                    zoom={{ value: viewport.zoom, min: minZoom }}
                    actions={{ zoomBy: viewport.zoomBy, reset: viewport.reset }}
                    cover={!!mode}
                    fullscreen={fullscreen}
                />
            </InHudHost>
        </>
    );
}
