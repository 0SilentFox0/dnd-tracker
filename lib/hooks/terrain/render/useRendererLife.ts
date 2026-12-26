import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';

import { useDrawFrames } from './useDrawFrames';

import { useWebglContext } from '@/lib/hooks/common';
import type { TerrainAssetCache } from '@/lib/utils/canvas/terrain/assets';
import { createTerrainRenderer, type TerrainRenderer } from '@/lib/utils/canvas/terrain/renderer';
import { createTerrainWorker } from '@/lib/workers/terrain-client';

/** The renderer of a canvas with its worker and frames: made on mount, and again after its WebGL context was lost. */
export function useRendererLife(canvasRef: RefObject<HTMLCanvasElement | null>, assets: RefObject<TerrainAssetCache>) {
    const rendererRef = useRef<TerrainRenderer | null>(null);

    const { lost, generation } = useWebglContext(canvasRef);

    const [renderer, setRenderer] = useState<TerrainRenderer | null>(null);

    /** The context generation `renderer` was created for. */
    const [builtFor, setBuiltFor] = useState(0);

    const [noWebgl, setNoWebgl] = useState(false);

    const usable = useCallback(() => (rendererRef.current?.lost ? null : rendererRef.current), []);

    const frames = useDrawFrames(usable);

    const { cancelDraw } = frames;

    // Created in an effect so StrictMode's mount/unmount/mount re-creates it on the same canvas.
    useEffect(() => {
        const canvas = canvasRef.current;

        if (!canvas || lost) return;

        const cache = assets.current;

        const worker = createTerrainWorker();

        const created = createTerrainRenderer(canvas, worker);

        rendererRef.current = created;
        setRenderer(created);
        setBuiltFor(generation);
        // after a lost context the editor may hold unsaved edits: it waits instead of giving way to the fallback
        setNoWebgl(!created && generation === 0);

        return () => {
            cancelDraw();
            created?.dispose();
            worker.dispose();
            rendererRef.current = null;
            cache.textures.clear();
        };
    }, [canvasRef, assets, lost, generation, cancelDraw]);

    return { renderer, usable, frames, noWebgl, setNoWebgl, context: { generation, builtFor, replaced: lost || builtFor !== generation } };
}
