'use client';

import { type Dispatch, type SetStateAction, useMemo } from 'react';

import type { LookController } from './types';

import { mapLookOf } from '@/lib/utils/battle/look/map-look';
import { applyLights, applyLook } from '@/lib/utils/battle/map-ops/scene-ops';
import type { BattleMapConfig, MapLight } from '@/types/battle-grid';

const NO_LIGHTS: readonly MapLight[] = [];

export function useLocalLookController({
    map,
    setMap,
}: {
    map: BattleMapConfig;
    setMap: Dispatch<SetStateAction<BattleMapConfig>>;
}): LookController {
    const look = mapLookOf(map);

    const lights = map.lights ?? look?.lights ?? NO_LIGHTS;

    return useMemo(
        () => ({
            look,
            lights,
            pending: false,
            setLook: (next, onSettled) => {
                setMap((m) => applyLook(m, next));
                onSettled?.();
            },
            setLights: (next, onSettled) => {
                setMap((m) => applyLights(m, next));
                onSettled?.();
            },
        }),
        [look, lights, setMap]
    );
}
