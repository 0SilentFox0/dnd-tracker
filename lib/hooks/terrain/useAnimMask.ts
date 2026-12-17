'use client';

import { useEffect, useState } from 'react';

import { loadImage } from '@/lib/utils/common/image-decode';

export interface AnimMaskImages {
    mask: HTMLImageElement;
    texture: HTMLImageElement;
}

export function useAnimMask(animUrl: string | null | undefined, textureUrl: string): AnimMaskImages | null {
    const [loaded, setLoaded] = useState<(AnimMaskImages & { key: string }) | null>(null);

    const key = animUrl ? `${animUrl}|${textureUrl}` : '';

    useEffect(() => {
        if (!animUrl) return;

        let cancelled = false;

        Promise.all([loadImage(animUrl), loadImage(textureUrl)])
            .then(([mask, texture]) => {
                if (!cancelled) setLoaded({ key, mask, texture });
            })
            .catch(() => {});

        return () => {
            cancelled = true;
        };
    }, [animUrl, textureUrl, key]);

    return loaded && loaded.key === key ? loaded : null;
}
