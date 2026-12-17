'use client';

import { LocationTerrainEditor } from './LocationTerrainEditor';

import { WorldTerrainEditor } from '@/components/terrain/world/WorldTerrainEditor';
import type { useTerrainEntryFlow } from '@/lib/hooks/terrain-location';

export function TerrainEntryEditor({ entry }: { entry: ReturnType<typeof useTerrainEntryFlow> }) {
    return entry.nested ? (
        <LocationTerrainEditor flow={entry.flow} />
    ) : (
        <WorldTerrainEditor flow={entry.flow} />
    );
}
