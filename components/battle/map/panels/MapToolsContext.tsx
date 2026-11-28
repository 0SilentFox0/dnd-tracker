'use client';

import { createContext, useContext } from 'react';

import type { useBattleMapScene } from '@/lib/hooks/battle';

type MapScene = NonNullable<ReturnType<typeof useBattleMapScene>>;

export type MapToolsValue = Pick<
    MapScene,
    'weatherTool' | 'followTurn' | 'fogTool'
>;

// null = no map scene (columns view / no map): map-bound tiles stay hidden
export const MapToolsContext = createContext<MapToolsValue | null>(null);

export const useMapTools = () => useContext(MapToolsContext);
