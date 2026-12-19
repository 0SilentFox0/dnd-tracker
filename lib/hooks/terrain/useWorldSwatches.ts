'use client';

import { useEffect, useEffectEvent, useState } from 'react';

import type { WorldScale } from '@/lib/constants/terrain/world-channels';
import { cachedWorldSwatches, renderWorldSwatches, type WorldSwatchId } from '@/lib/utils/canvas/terrain/world/swatches';
import type { StampLook, TerrainStyle } from '@/types/terrain';

/** Rendered previews of world tool options; empty until ready (or without WebGL2). */
export function useWorldSwatches(
    ids: readonly WorldSwatchId[],
    style: TerrainStyle,
    worldScale: WorldScale,
    look: StampLook = 'painted'
): Map<WorldSwatchId, string> {
    const key = `${style}|${worldScale}|${look}|${ids.join(',')}`;

    const [rendered, setRendered] = useState<{ key: string; map: Map<WorldSwatchId, string> }>(() => ({
        key,
        map: cachedWorldSwatches(ids, style, worldScale, look),
    }));

    const render = useEffectEvent(() => renderWorldSwatches(ids, style, worldScale, undefined, look));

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
