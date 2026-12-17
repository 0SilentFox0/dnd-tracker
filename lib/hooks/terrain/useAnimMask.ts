'use client';

import { useEffect, useState } from 'react';

import { loadImage } from '@/lib/utils/common/image-decode';

export interface AnimMaskImages {
    mask: TexImageSource;
    texture: TexImageSource;
}

// The baked anim mask holds coverage in R (any animated material), G (water) and B (lava) with alpha 255; the shader reads alpha, so R is copied into it.
export function maskToAlpha(image: HTMLImageElement): HTMLCanvasElement | null {
    const canvas = document.createElement('canvas');

    canvas.width = image.naturalWidth || image.width;
    canvas.height = image.naturalHeight || image.height;

    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    if (!ctx) return null;

    ctx.drawImage(image, 0, 0);

    const data = ctx.getImageData(0, 0, canvas.width, canvas.height);

    for (let i = 0; i < data.data.length; i += 4) {
        data.data[i + 3] = data.data[i];
        data.data[i] = data.data[i + 1] = data.data[i + 2] = 255;
    }

    ctx.putImageData(data, 0, 0);

    return canvas;
}

export function useAnimMask(animUrl: string | null | undefined, textureUrl: string): AnimMaskImages | null {
    const [loaded, setLoaded] = useState<(AnimMaskImages & { key: string }) | null>(null);

    const key = animUrl ? `${animUrl}|${textureUrl}` : '';

    useEffect(() => {
        if (!animUrl) return;

        let cancelled = false;

        Promise.all([loadImage(animUrl), loadImage(textureUrl)])
            .then(([maskImage, texture]) => {
                const mask = maskToAlpha(maskImage);

                if (!cancelled && mask) setLoaded({ key, mask, texture });
            })
            .catch(() => {});

        return () => {
            cancelled = true;
        };
    }, [animUrl, textureUrl, key]);

    return loaded && loaded.key === key ? loaded : null;
}
