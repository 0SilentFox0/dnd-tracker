'use client';

import { useEffect, useEffectEvent, useState } from 'react';

import { cachedSwatches, renderMaterialSwatches } from '@/lib/utils/canvas/terrain/swatches';
import type { MaterialId, TerrainStyle } from '@/types/terrain';

/** Palette previews rendered by the terrain renderer; empty until ready (or without WebGL2). */
export function useMaterialSwatches(ids: readonly MaterialId[], style: TerrainStyle): Map<MaterialId, string> {
    const key = `${style}|${ids.join(',')}`;

    const [rendered, setRendered] = useState<{ key: string; map: Map<MaterialId, string> }>(() => ({
        key,
        map: cachedSwatches(ids, style),
    }));

    const render = useEffectEvent(() => renderMaterialSwatches(ids, style));

    useEffect(() => {
        let cancelled = false;

        const run = () => {
            void render().then((map) => {
                if (!cancelled) setRendered({ key, map });
            });
        };

        const hasIdle = typeof window.requestIdleCallback === 'function';

        const handle = hasIdle ? window.requestIdleCallback(run) : window.setTimeout(run, 0);

        return () => {
            cancelled = true;

            if (hasIdle) window.cancelIdleCallback(handle);
            else window.clearTimeout(handle);
        };
    }, [key]);

    return rendered.key === key ? rendered.map : new Map();
}
