'use client';

import { useEffect, useEffectEvent, useState } from 'react';

import type { WorldScale } from '@/lib/constants/terrain/world-channels';
import { cachedWorldSwatches, renderWorldSwatches, type WorldSwatchId } from '@/lib/utils/canvas/terrain/world/swatches';
import { whenIdle } from '@/lib/utils/common/async/idle';
import type { StampLook, TerrainStyle } from '@/types/maps/terrain';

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

    const render = useEffectEvent((cancelled: () => boolean) =>
        renderWorldSwatches(ids, style, worldScale, undefined, look, cancelled)
    );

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
