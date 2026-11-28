'use client';

import { useEffect, useRef } from 'react';

import { useCoarsePointer, useFogQuality } from '@/lib/hooks/common';
import { startHeroFog } from '@/lib/utils/canvas/fog/hero-fog';

export function LandingHeroFog() {
    const ref = useRef<HTMLCanvasElement>(null);

    const quality = useFogQuality({ trackHidden: false });

    const coarse = useCoarsePointer();

    useEffect(() => {
        const canvas = ref.current;

        if (!canvas) return;

        // without WebGL2 the map simply stays unfogged
        const cleanup = startHeroFog(canvas, {
            live: quality === 'live',
            pointer: !coarse,
        });

        return cleanup ?? undefined;
    }, [quality, coarse]);

    return (
        <div aria-hidden className="ld-fog-wrap ld-fog-hero">
            <canvas ref={ref} className="ld-fog-canvas" />
        </div>
    );
}
