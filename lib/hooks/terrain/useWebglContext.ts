'use client';

import { type RefObject, useEffect, useState } from 'react';

type CanvasSource = HTMLCanvasElement | null | RefObject<HTMLCanvasElement | null>;

const elementOf = (source: CanvasSource) => (source && 'current' in source ? source.current : source);

/**
 * Follows the WebGL context of a canvas and asks the browser to give a lost one back. An effect that creates GL
 * objects depends on both values and creates nothing while `lost`; keep the canvas mounted, or `restored` never comes.
 */
export function useWebglContext(source: CanvasSource) {
    const [context, setContext] = useState({ lost: false, generation: 0 });

    useEffect(() => {
        const canvas = elementOf(source);

        if (!canvas) return;

        const onLost = (e: Event) => {
            e.preventDefault();
            setContext(({ generation }) => ({ lost: true, generation }));
        };

        const onRestored = () => setContext(({ generation }) => ({ lost: false, generation: generation + 1 }));

        canvas.addEventListener('webglcontextlost', onLost);
        canvas.addEventListener('webglcontextrestored', onRestored);

        return () => {
            canvas.removeEventListener('webglcontextlost', onLost);
            canvas.removeEventListener('webglcontextrestored', onRestored);
        };
    }, [source]);

    return context;
}
