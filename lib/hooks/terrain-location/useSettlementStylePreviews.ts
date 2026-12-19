'use client';

import { useEffect, useState } from 'react';

import { cachedSettlementPreviews, renderSettlementPreviews, settlementPreviewKey } from '@/lib/utils/canvas/terrain/settlement/style-preview';
import { loadSettlementTextures } from '@/lib/utils/canvas/terrain/settlement/texture-load';
import type { StampLook, TerrainStyle } from '@/types/terrain';

/** Style-card previews painted in idle time; `previewOf` is undefined until ready. */
export function useSettlementStylePreviews() {
    const [map, setMap] = useState(cachedSettlementPreviews);

    useEffect(() => {
        let cancelled = false;

        const run = () => {
            loadSettlementTextures()
                .then((tex) => {
                    if (!cancelled) setMap(renderSettlementPreviews(tex));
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
    }, []);

    return { previewOf: (style: TerrainStyle, look: StampLook) => map.get(settlementPreviewKey(style, look)) };
}
