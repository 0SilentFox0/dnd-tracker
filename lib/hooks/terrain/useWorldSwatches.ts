'use client';

import { useEffect, useState } from 'react';

import type { WorldScale } from '@/lib/constants/terrain/world-channels';
import { cachedWorldSwatches, renderWorldSwatches, type WorldSwatchId } from '@/lib/utils/canvas/terrain/world/swatches';
import type { TerrainStyle } from '@/types/terrain';

/** Rendered previews of world tool options; empty until ready (or without WebGL2). */
export function useWorldSwatches(
    ids: readonly WorldSwatchId[],
    style: TerrainStyle,
    worldScale: WorldScale
): Map<WorldSwatchId, string> {
    const key = `${style}|${worldScale}|${ids.join(',')}`;

    const [rendered, setRendered] = useState<{ key: string; map: Map<WorldSwatchId, string> }>(() => ({
        key,
        map: cachedWorldSwatches(ids, style, worldScale),
    }));

    useEffect(() => {
        let cancelled = false;

        const run = () => {
            void renderWorldSwatches(ids, style, worldScale).then((map) => {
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
        // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` encodes ids, style and scale
    }, [key]);

    return rendered.key === key ? rendered.map : new Map();
}
