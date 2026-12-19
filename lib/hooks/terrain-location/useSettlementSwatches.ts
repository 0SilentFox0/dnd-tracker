'use client';

import { useEffect, useState } from 'react';

import { cachedSettlementSwatches, renderSettlementSwatches } from '@/lib/utils/canvas/terrain/settlement/swatches';
import { loadSettlementTextures } from '@/lib/utils/canvas/terrain/settlement/texture-load';
import type { PaletteId } from '@/lib/utils/terrain/settlement/edit/palette';
import type { TerrainStyle } from '@/types/terrain';

/** Palette thumbnails rendered by the map painter in idle time; empty until ready. */
export function useSettlementSwatches(style: TerrainStyle): Map<PaletteId, string> {
    const [rendered, setRendered] = useState<{ style: TerrainStyle; map: Map<PaletteId, string> }>(() => ({
        style,
        map: cachedSettlementSwatches(style),
    }));

    useEffect(() => {
        let cancelled = false;

        const run = () => {
            loadSettlementTextures()
                .then((tex) => {
                    if (!cancelled) setRendered({ style, map: renderSettlementSwatches(style, tex) });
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
    }, [style]);

    return rendered.style === style ? rendered.map : new Map();
}
