'use client';

import { useEffect, useState } from 'react';

import { cachedSettlementSwatches, renderSettlementSwatches } from '@/lib/utils/canvas/terrain/settlement/swatches';
import { loadSettlementTextures } from '@/lib/utils/canvas/terrain/settlement/texture-load';
import type { PaletteId } from '@/lib/utils/terrain/settlement/edit/palette';
import type { StampLook, TerrainStyle } from '@/types/terrain';

/** Palette thumbnails rendered by the map painter in idle time; empty until ready. */
export function useSettlementSwatches(style: TerrainStyle, look: StampLook = 'schematic'): Map<PaletteId, string> {
    const [rendered, setRendered] = useState<{ style: TerrainStyle; look: StampLook; map: Map<PaletteId, string> }>(() => ({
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
