'use client';

import { useEffect, useState } from 'react';

import { cachedSettlementPreviews, settlementPreviewKey } from '@/lib/utils/canvas/terrain/settlement/preview/style-preview';
import { loadSettlementPreviews } from '@/lib/utils/canvas/terrain/settlement/preview/thumb-loader';
import { whenIdle } from '@/lib/utils/common/async/idle';
import type { StampLook, TerrainStyle } from '@/types/maps/terrain';

/** Style-card previews painted in idle time; `previewOf` is undefined until ready. */
export function useSettlementStylePreviews() {
    const [map, setMap] = useState(cachedSettlementPreviews);

    useEffect(() => {
        let cancelled = false;

        const run = () => {
            loadSettlementPreviews()
                .then((made) => {
                    if (!cancelled) setMap(made);
                })
                .catch(() => {});
        };

        const cancelIdle = whenIdle(run);

        return () => {
            cancelled = true;
            cancelIdle();
        };
    }, []);

    return { previewOf: (style: TerrainStyle, look: StampLook) => map.get(settlementPreviewKey(style, look)) };
}
