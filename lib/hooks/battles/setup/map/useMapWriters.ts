import { type Dispatch, type SetStateAction, useCallback } from 'react';

import type { MapBiome } from '@/lib/constants/battle/map-biomes';
import { withPlainGrid } from '@/lib/utils/battle/grid';
import { withArtPatch, withoutArt } from '@/lib/utils/battle/map-art/draft-patch';
import type { BattleMapConfig, MapMotion } from '@/types/battle/grid';
import type { ArtMapPatch } from '@/types/maps/battle-map';

/** Setters of single fields of the edited map that need no checks. */
export function useMapWriters(
    setMap: Dispatch<SetStateAction<BattleMapConfig>>
) {
    const setOpacity = useCallback(
        (opacity: number) => setMap((m) => ({ ...m, opacity })),
        [setMap]
    );

    const startPlainGrid = useCallback(
        () => setMap((m) => withPlainGrid(m)),
        [setMap]
    );

    const replaceMap = useCallback(
        (next: BattleMapConfig) => setMap(next),
        [setMap]
    );

    const applyArt = useCallback(
        (patch: ArtMapPatch, known: readonly BattleMapConfig[]) =>
            setMap((m) => withArtPatch(m, patch, known)),
        [setMap]
    );

    const dropArt = useCallback(() => setMap(withoutArt), [setMap]);

    const setStartZones = useCallback(
        (startZones: BattleMapConfig['startZones']) =>
            setMap(({ startZones: _zones, ...m }) =>
                startZones ? { ...m, startZones } : m
            ),
        [setMap]
    );

    const setBiome = useCallback(
        (biome: MapBiome | undefined) => setMap((m) => ({ ...m, biome })),
        [setMap]
    );

    const setMotion = useCallback(
        (motion: MapMotion | null) => setMap((m) => ({ ...m, motion })),
        [setMap]
    );

    return {
        setOpacity,
        startPlainGrid,
        replaceMap,
        applyArt,
        dropArt,
        setStartZones,
        setBiome,
        setMotion,
    };
}
