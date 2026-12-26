'use client';

import { useMemo } from 'react';

import { useCarriedLights } from './useCarriedLights';
import { useLightEmitters } from './useLightEmitters';

import { manualLightsOf } from '@/lib/utils/battle/look/lights';
import {
    ambientLevelOf,
    artLightsToMapLights,
} from '@/lib/utils/battle/map-art/dynamic-light';
import { isDimmed } from '@/lib/utils/battle/vision/lit-sees';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';
import type { MapArtScene } from '@/types/maps/battle-map';

interface Params {
    map: BattleMapConfig;
    art?: { scene: MapArtScene } | null;
    participants: BattleParticipant[];
    cellFeet?: number;
}

/** Light sources of the participants and the map the lighting canvas draws: art preview lights plus the carried ones. */
export function useStageLight({ map, art, participants, cellFeet }: Params) {
    const emitters = useLightEmitters(participants, map);

    const carried = useCarriedLights(participants, emitters, map, cellFeet);

    const lightMap = useMemo<BattleMapConfig>(() => {
        const base = art
            ? {
                  ...map,
                  lights: artLightsToMapLights(art.scene.lights, map),
                  ambientLight: ambientLevelOf(art.scene.ambient.darkness),
              }
            : map;

        return carried.length && isDimmed(base)
            ? { ...base, lights: [...manualLightsOf(base), ...carried] }
            : base;
    }, [art, map, carried]);

    return { emitters, lightMap };
}
