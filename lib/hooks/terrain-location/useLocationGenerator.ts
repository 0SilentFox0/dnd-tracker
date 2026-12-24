'use client';

import { useCallback, useRef } from 'react';

import { protoType } from '@/lib/constants/terrain/settlement';
import { useTranslator } from '@/lib/i18n/use-translator';
import { painted } from '@/lib/utils/common/in-slices';
import { DEFAULT_LOCATION_PARAMS, type LocationGenParams, type NameResolver } from '@/lib/utils/terrain/generate/settlement/scene';
import type { TerrainGenerator } from '@/types/terrain';

type Generate = typeof import('@/lib/utils/terrain/generate/settlement/scene').generateLocationScene;

/** The generator is code-split: `load()` must resolve before the returned `generate` is called. */
export function useLocationGenerator() {
    const t = useTranslator('terrain');

    const loaded = useRef<Generate | null>(null);

    const tRef = useRef(t);

    tRef.current = t;

    const load = useCallback(async () => {
        if (loaded.current) return;

        loaded.current = (await import('@/lib/utils/terrain/generate/settlement/scene')).generateLocationScene;
    }, []);

    const generate = useCallback<TerrainGenerator>(async (req, signal) => {
        const run = loaded.current;

        if (!run) throw new Error('Location generator is not loaded');

        // it runs in one piece on the page, so whatever says that it is busy has to be drawn first
        await painted();
        signal?.throwIfAborted();

        const names: NameResolver = ({ prefix, suffix }, kind) => {
            const type = protoType(kind);

            return {
                name: `${tRef.current(`location.names.prefix.${prefix}`)}${tRef.current(`location.names.suffix.${type}.${suffix}`)}`,
                subtitle: tRef.current(`location.subtitle.${kind}`),
            };
        };

        return run(req, { ...DEFAULT_LOCATION_PARAMS, ...(req.extra as Partial<LocationGenParams> | undefined) }, names);
    }, []);

    return { generate, load };
}
