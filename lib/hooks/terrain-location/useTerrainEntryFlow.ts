'use client';

import { useLocationGenerator } from './useLocationGenerator';

import type { WorldScale } from '@/lib/constants/terrain/world-channels';
import { useWorldTerrainFlow, type WorldTerrainFlowArgs } from '@/lib/hooks/terrain';
import { generateWorldLazy } from '@/lib/utils/terrain/generate/world/lazy';

export type EntryMode = 'world' | 'location';

type Args = Omit<WorldTerrainFlowArgs, 'generate' | 'mode' | 'worldScale'> & { mode: EntryMode; nested?: boolean };

const REGION_SCALE: WorldScale = 1;

/** World-map flow that switches to the settlement generator and editor for location maps; a nested region defaults to the region scale. */
export function useTerrainEntryFlow({ mode, nested = false, ...args }: Args) {
    const location = useLocationGenerator();

    const flow = useWorldTerrainFlow({
        ...args,
        mode,
        worldScale: nested ? REGION_SCALE : undefined,
        generate: mode === 'location' ? location.generate : generateWorldLazy,
    });

    const open = async (kind: 'paint' | 'generate') => {
        if (mode === 'location' && kind === 'generate') await location.load();

        await flow.open(kind);
    };

    return { flow, open, mode };
}
