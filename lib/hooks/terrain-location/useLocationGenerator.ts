'use client';

import { useCallback, useRef } from 'react';

import type { TerrainGenerator } from '@/lib/hooks/terrain';
import type { LocationKind } from '@/lib/utils/terrain/generate/location/params';

type Generate = typeof import('@/lib/utils/terrain/generate/location').generateLocation;

/** The generator is code-split: `load()` must resolve before the returned `generate` is called. */
export function useLocationGenerator() {
    const loaded = useRef<Generate | null>(null);

    const load = useCallback(async () => {
        if (loaded.current) return;

        loaded.current = (await import('@/lib/utils/terrain/generate/location')).generateLocation;
    }, []);

    const generate = useCallback<TerrainGenerator>((req) => {
        if (!loaded.current) throw new Error('Location generator is not loaded');

        return loaded.current({
            seed: req.seed,
            size: req.size,
            style: req.style,
            kind: (req.extra?.kind as LocationKind | undefined) ?? 'village',
        });
    }, []);

    return { generate, load };
}
