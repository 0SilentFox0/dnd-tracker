'use client';

import { useEffect, useState } from 'react';

import { decodeMaskPng } from '@/lib/utils/canvas/terrain/bake/png';
import { toMediaUrl } from '@/lib/utils/common/image-url';
import { animFormatOf } from '@/lib/utils/terrain/world/anim-mask';

export interface WorldAnimMask {
    format: ReturnType<typeof animFormatOf>;
    rgba: Uint8ClampedArray;
    w: number;
    h: number;
}

export function useWorldAnimMask(animUrl: string | null | undefined): WorldAnimMask | null {
    const [loaded, setLoaded] = useState<(WorldAnimMask & { url: string }) | null>(null);

    useEffect(() => {
        if (!animUrl) return;

        let cancelled = false;

        fetch(toMediaUrl(animUrl))
            .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
            .then(decodeMaskPng)
            .then(({ data, w, h }) => {
                if (!cancelled) setLoaded({ url: animUrl, format: animFormatOf(data), rgba: data, w, h });
            })
            .catch(() => {});

        return () => {
            cancelled = true;
        };
    }, [animUrl]);

    return animUrl && loaded?.url === animUrl ? loaded : null;
}
