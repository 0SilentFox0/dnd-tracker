'use client';

import { useEffect, useEffectEvent, useState } from 'react';

import { cachedSwatches, renderMaterialSwatches } from '@/lib/utils/canvas/terrain/swatches';
import type { MaterialId, TerrainMode, TerrainStyle } from '@/types/terrain';

/** Palette previews rendered by the terrain renderer; empty until ready (or without WebGL2). */
export function useMaterialSwatches(ids: readonly MaterialId[], style: TerrainStyle, mode: TerrainMode = 'battle'): Map<MaterialId, string> {
    const key = `${mode}|${style}|${ids.join(',')}`;

    const [rendered, setRendered] = useState<{ key: string; map: Map<MaterialId, string> }>(() => ({
        key,
        map: cachedSwatches(ids, style, mode),
    }));

    const render = useEffectEvent(() => renderMaterialSwatches(ids, style, undefined, mode));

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
