'use client';

import dynamic from 'next/dynamic';

import type { useWorldTerrainFlow } from '@/lib/hooks/terrain';

const WorldTerrainEditor = dynamic(
    () => import('@/components/terrain/world/WorldTerrainEditor').then((m) => m.WorldTerrainEditor),
    { ssr: false }
);

/** Keeps the renderer, shaders and generator out of the world editor chunk until the first Paint or Generate. */
export function LazyWorldTerrainEditor({ flow }: { flow: ReturnType<typeof useWorldTerrainFlow> }) {
    if (!flow.editorProps && !flow.dialog.open) return null;

    return <WorldTerrainEditor flow={flow} />;
}
