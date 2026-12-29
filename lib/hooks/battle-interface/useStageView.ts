'use client';

import { useState } from 'react';

import { chordBlocked } from '@/lib/hooks/common/input/shortcut-guard';
import { useEscape } from '@/lib/hooks/common/input/useEscape';
import { clamp } from '@/lib/utils/common/clamp';

const MIN_ZOOM = 0.5;

const MAX_ZOOM = 2;

const ZOOM_STEP = 0.25;

const zoomed = (zoom: number) => clamp(zoom, MIN_ZOOM, MAX_ZOOM);

/** How the editor shows its stage; nothing here is stored */
export function useStageView(onPreviewEnd?: () => void) {
    const [zoom, setZoom] = useState(1);

    const [grid, setGrid] = useState(true);

    const [guides, setGuides] = useState(true);

    const [preview, setPreviewState] = useState(false);

    const setPreview = (on: boolean) => {
        setPreviewState(on);

        if (!on) onPreviewEnd?.();
    };

    // Escape of an open dialog belongs to the dialog
    useEscape(
        preview,
        (e) => {
            if (!chordBlocked(e)) setPreview(false);
        },
        { preventDefault: false }
    );

    return {
        zoom,
        zoomIn: () => setZoom((z) => zoomed(z + ZOOM_STEP)),
        zoomOut: () => setZoom((z) => zoomed(z - ZOOM_STEP)),
        fit: () => setZoom(1),
        grid,
        setGrid,
        guides,
        setGuides,
        preview,
        setPreview,
    };
}
