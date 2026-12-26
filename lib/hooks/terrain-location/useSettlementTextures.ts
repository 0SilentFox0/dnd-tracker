'use client';

import { useEffect, useState } from 'react';

import { loadSettlementTextures } from '@/lib/utils/canvas/terrain/settlement/preview/texture-load';
import type { SettlementTextures } from '@/lib/utils/canvas/terrain/settlement/textures';

/** Null until the roof textures are decoded (the editor draws flat fallbacks meanwhile). */
export function useSettlementTextures(): SettlementTextures | null {
    const [tex, setTex] = useState<SettlementTextures | null>(null);

    useEffect(() => {
        let cancelled = false;

        loadSettlementTextures()
            .then((t) => {
                if (!cancelled) setTex(t);
            })
            .catch(() => {});

        return () => {
            cancelled = true;
        };
    }, []);

    return tex;
}
