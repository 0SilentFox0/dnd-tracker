'use client';

import { useEffect, useMemo, useState } from 'react';

import type { WorldAnimMask } from './useWorldAnimMask';

import { alphaMask } from '@/lib/utils/canvas/terrain/anim/alpha-mask';
import { loadImage } from '@/lib/utils/common/browser/image-decode';

export interface AnimMaskImages {
    mask: TexImageSource;
    texture: TexImageSource;
}

/** The first baked anim masks hold the coverage in R (any animated material); the shader reads alpha. */
export function useAnimMask(source: Pick<WorldAnimMask, 'rgba' | 'w' | 'h'>, textureUrl: string): AnimMaskImages | null {
    const mask = useMemo(() => alphaMask(source, 0), [source]);

    const [loaded, setLoaded] = useState<{ url: string; image: TexImageSource } | null>(null);

    useEffect(() => {
        let cancelled = false;

        loadImage(textureUrl)
            .then((image) => {
                if (!cancelled) setLoaded({ url: textureUrl, image });
            })
            .catch(() => {});

        return () => {
            cancelled = true;
        };
    }, [textureUrl]);

    const texture = loaded?.url === textureUrl ? loaded.image : null;

    return useMemo(() => (mask && texture ? { mask, texture } : null), [mask, texture]);
}
