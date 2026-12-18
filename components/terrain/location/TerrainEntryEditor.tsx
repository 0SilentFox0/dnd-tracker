'use client';

import dynamic from 'next/dynamic';

import type { useTerrainEntryFlow } from '@/lib/hooks/terrain-location';

const LocationTerrainEditor = dynamic(
    () => import('./LocationTerrainEditor').then((m) => m.LocationTerrainEditor),
    { ssr: false }
);

const WorldTerrainEditor = dynamic(
    () => import('@/components/terrain/world/WorldTerrainEditor').then((m) => m.WorldTerrainEditor),
    { ssr: false }
);

/** Keeps the renderer, shaders and generators out of the world editor chunk until the first Paint or Generate. */
export function TerrainEntryEditor({ entry }: { entry: ReturnType<typeof useTerrainEntryFlow> }) {
    const { flow } = entry;

    if (!flow.editorProps && !flow.dialog.open) return null;

    const world = flow.editorProps ? flow.editorProps.mode === 'world' : !entry.nested;

    return !world ? <LocationTerrainEditor flow={flow} /> : <WorldTerrainEditor flow={flow} />;
}
