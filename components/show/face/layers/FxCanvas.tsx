'use client';

import { useState } from 'react';

import type { SlideFxEffect } from '@/components/fx/slide-fx/types';
import { useSlideFx } from '@/components/fx/slide-fx/use-slide-fx';

export function FxCanvas({
    effects,
    view,
}: {
    effects: SlideFxEffect[];
    view: { mode: 'live' | 'frame'; density: number };
}) {
    const [el, setEl] = useState<HTMLCanvasElement | null>(null);

    useSlideFx(el, effects, {
        running: view.mode === 'live',
        density: view.density,
    });

    return (
        <canvas
            ref={setEl}
            data-slide-fx
            className="pointer-events-none absolute inset-0 size-full"
        />
    );
}
