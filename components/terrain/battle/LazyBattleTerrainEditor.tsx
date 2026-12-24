'use client';

import dynamic from 'next/dynamic';

/** Keeps the renderer, shaders and brushes out of the map editor chunk until the painter opens. */
export const LazyBattleTerrainEditor = dynamic(
    () => import('./BattleTerrainEditor').then((m) => m.BattleTerrainEditor),
    { ssr: false }
);
