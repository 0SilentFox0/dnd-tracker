'use client';

import { useEffect, useEffectEvent, useState } from 'react';

import { cachedSwatches, renderMaterialSwatches } from '@/lib/utils/canvas/terrain/preview/swatches';
import { whenIdle } from '@/lib/utils/common/async/idle';
import type { MaterialId, TerrainMode, TerrainStyle } from '@/types/maps/terrain';

/** Palette previews rendered by the terrain renderer; empty until ready (or without WebGL2). */
export function useMaterialSwatches(ids: readonly MaterialId[], style: TerrainStyle, mode: TerrainMode = 'battle'): Map<MaterialId, string> {
    const key = `${mode}|${style}|${ids.join(',')}`;

    const [rendered, setRendered] = useState<{ key: string; map: Map<MaterialId, string> }>(() => ({
        key,
        map: cachedSwatches(ids, style, mode),
    }));

    const render = useEffectEvent((cancelled: () => boolean) => renderMaterialSwatches(ids, style, undefined, mode, cancelled));

    useEffect(() => {
        let cancelled = false;

        const run = () => {
            void render(() => cancelled).then((map) => {
                if (!cancelled) setRendered({ key, map });
            });
        };

        const cancelIdle = whenIdle(run);

        return () => {
            cancelled = true;
            cancelIdle();
        };
    }, [key]);

    return rendered.key === key ? rendered.map : new Map();
}
