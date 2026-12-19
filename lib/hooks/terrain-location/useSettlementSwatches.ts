'use client';

import { useEffect, useState } from 'react';

import { cachedSettlementSwatches, renderSettlementSwatches, type SettlementSwatchId } from '@/lib/utils/canvas/terrain/settlement/swatches';
import { loadSettlementTextures } from '@/lib/utils/canvas/terrain/settlement/texture-load';
import type { StampLook, TerrainStyle } from '@/types/terrain';

/** Palette and parameter (`roof:`, `shape:`, `road:`) thumbnails rendered by the map painter in idle time; empty until ready. */
export function useSettlementSwatches(style: TerrainStyle, look: StampLook = 'schematic'): Map<SettlementSwatchId, string> {
    const [rendered, setRendered] = useState<{ style: TerrainStyle; look: StampLook; map: Map<SettlementSwatchId, string> }>(() => ({
        style,
        look,
        map: cachedSettlementSwatches(style, look),
    }));

    useEffect(() => {
        let cancelled = false;

        const run = () => {
            loadSettlementTextures()
                .then((tex) => {
                    if (!cancelled) setRendered({ style, look, map: renderSettlementSwatches(style, tex, undefined, look) });
                })
                .catch(() => {});
        };

        const idle = typeof window.requestIdleCallback === 'function';

        const handle = idle ? window.requestIdleCallback(run) : window.setTimeout(run, 0);

        return () => {
            cancelled = true;

            if (idle) window.cancelIdleCallback(handle);
            else window.clearTimeout(handle);
        };
    }, [style, look]);

    return rendered.style === style && rendered.look === look ? rendered.map : new Map();
}
