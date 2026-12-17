'use client';

import { useLocationGenerator } from './useLocationGenerator';

import { useWorldTerrainFlow, type WorldTerrainFlowArgs } from '@/lib/hooks/terrain';
import { generateWorld } from '@/lib/utils/terrain/generate/world';

type Args = Omit<WorldTerrainFlowArgs, 'generate' | 'mode'> & { nested: boolean };

/** World-map flow that switches to the settlement generator and editor for nested (location) maps. */
export function useTerrainEntryFlow({ nested, ...args }: Args) {
    const location = useLocationGenerator();

    const flow = useWorldTerrainFlow({
        ...args,
        mode: nested ? 'location' : 'world',
        generate: nested ? location.generate : generateWorld,
    });

    const open = async (kind: 'paint' | 'generate') => {
        if (nested) await location.load();

        await flow.open(kind);
    };

    return { flow, open, nested };
}
