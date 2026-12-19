'use client';

import { useEffect, useEffectEvent, useState } from 'react';

import {
    cachedStylePreviews,
    renderStylePreviews,
    stylePreviewKey,
    type StylePreviewSpec,
} from '@/lib/utils/canvas/terrain/world/style-previews';

/** Rendered map-style previews keyed by `stylePreviewKey`; empty until ready (or without WebGL2). */
export function useStylePreviews(specs: readonly StylePreviewSpec[]): Map<string, string> {
    const key = specs.map(stylePreviewKey).join(',');

    const [rendered, setRendered] = useState<{ key: string; map: Map<string, string> }>(() => ({
        key,
        map: cachedStylePreviews(specs),
    }));

    const render = useEffectEvent(() => renderStylePreviews(specs));

    useEffect(() => {
        let cancelled = false;

        const run = () => {
            void render().then((map) => {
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
    }, [key]);

    return rendered.key === key ? rendered.map : new Map();
}
