'use client';

import { useLocationGenerator } from './useLocationGenerator';

import { useWorldTerrainFlow, type WorldTerrainFlowArgs } from '@/lib/hooks/terrain';
import { generateWorldLazy } from '@/lib/utils/terrain/generate/world/lazy';

type Args = Omit<WorldTerrainFlowArgs, 'generate' | 'mode'> & { nested: boolean };

/** World-map flow that switches to the settlement generator and editor for nested (location) maps. */
export function useTerrainEntryFlow({ nested, ...args }: Args) {
    const location = useLocationGenerator();

    const flow = useWorldTerrainFlow({
        ...args,
        mode: nested ? 'location' : 'world',
        generate: nested ? location.generate : generateWorldLazy,
    });

    const open = async (kind: 'paint' | 'generate') => {
        if (nested && kind === 'generate') await location.load();

        await flow.open(kind);
    };

    return { flow, open, nested };
}
