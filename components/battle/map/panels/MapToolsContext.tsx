'use client';

import {
    createContext,
    type ReactNode,
    useContext,
    useEffect,
    useState,
} from 'react';

import type { useBattleMapScene } from '@/lib/hooks/battle';

type MapScene = NonNullable<ReturnType<typeof useBattleMapScene>>;

export type MapToolsValue = Pick<MapScene, 'followTurn' | 'fogTool'> & {
    fogView?: FogViewSettings;
};

/** The fog switches the grid moves from over the map into the settings menu */
export interface FogViewSettings {
    remember: { on: boolean; set: (on: boolean) => void } | null;
    share: { on: boolean; set: (on: boolean) => void } | null;
}

type Publish = (value: MapToolsValue | null) => void;

// null = no map scene (columns view / no map): map-bound tiles stay hidden
export const MapToolsContext = createContext<MapToolsValue | null>(null);

export const MapToolsPublishContext = createContext<Publish | null>(null);

export const useMapTools = () => useContext(MapToolsContext);

export function MapToolsProvider({ children }: { children: ReactNode }) {
    const [value, setValue] = useState<MapToolsValue | null>(null);

    return (
        <MapToolsPublishContext value={setValue}>
            <MapToolsContext value={value}>{children}</MapToolsContext>
        </MapToolsPublishContext>
    );
}

export function usePublishMapTools(value: MapToolsValue) {
    const publish = useContext(MapToolsPublishContext);

    useEffect(() => {
        publish?.(value);

        return () => publish?.(null);
    }, [publish, value]);
}
