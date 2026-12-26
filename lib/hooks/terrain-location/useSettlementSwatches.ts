'use client';

import { useEffect, useState } from 'react';

import { cachedSettlementSwatches, type SettlementSwatchId } from '@/lib/utils/canvas/terrain/settlement/preview/swatches';
import { loadSettlementSwatches } from '@/lib/utils/canvas/terrain/settlement/preview/thumb-loader';
import type { StampLook, TerrainStyle } from '@/types/maps/terrain';

/** Palette and parameter (`roof:`, `shape:`, `road:`) thumbnails rendered by the map painter off the page; empty until ready. */
export function useSettlementSwatches(style: TerrainStyle, look: StampLook = 'schematic'): Map<SettlementSwatchId, string> {
    const [rendered, setRendered] = useState<{ style: TerrainStyle; look: StampLook; map: Map<SettlementSwatchId, string> }>(() => ({
        style,
        look,
        map: cachedSettlementSwatches(style, look),
    }));

    useEffect(() => {
        const stop = new AbortController();

        loadSettlementSwatches(style, look, stop.signal)
            .then((map) => {
                if (map && !stop.signal.aborted) setRendered({ style, look, map });
            })
            .catch(() => {});

        return () => stop.abort();
    }, [style, look]);

    return rendered.style === style && rendered.look === look ? rendered.map : new Map();
}
