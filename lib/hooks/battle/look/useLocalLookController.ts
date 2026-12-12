'use client';

import { type Dispatch, type SetStateAction, useMemo } from 'react';

import type { LookController } from './types';

import { manualLightsOf } from '@/lib/utils/battle/look/lights';
import { mapLookOf } from '@/lib/utils/battle/look/map-look';
import { applyLights, applyLook } from '@/lib/utils/battle/map-ops/scene-ops';
import type { BattleMapConfig } from '@/types/battle-grid';

export function useLocalLookController({
    map,
    setMap,
}: {
    map: BattleMapConfig;
    setMap: Dispatch<SetStateAction<BattleMapConfig>>;
}): LookController {
    const look = mapLookOf(map);

    const lights = manualLightsOf(map);

    return useMemo(
        () => ({
            look,
            lights,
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
