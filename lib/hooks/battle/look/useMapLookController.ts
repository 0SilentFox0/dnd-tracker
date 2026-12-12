'use client';

import { useMemo } from 'react';

import type { LookController } from './types';

import { manualLightsOf, NO_LIGHTS } from '@/lib/utils/battle/look/lights';
import { mapLookOf } from '@/lib/utils/battle/look/map-look';
import type { MapLookData } from '@/types/api';
import type { BattleMapConfig } from '@/types/battle-grid';

interface Mutation {
    mutate(data: MapLookData, options?: { onSettled?: () => void }): void;
}

export function useMapLookController({
    map,
    mutation: { mutate },
}: {
    map: BattleMapConfig | null;
    mutation: Mutation;
}): LookController {
    const look = map ? mapLookOf(map) : undefined;

    const lights = map ? manualLightsOf(map) : NO_LIGHTS;

    return useMemo(
        () => ({
            look,
            lights,
            setLook: (next, onSettled) =>
                mutate({ look: next }, onSettled && { onSettled }),
            setLights: (next, onSettled) =>
                mutate({ lights: next }, onSettled && { onSettled }),
        }),
        [look, lights, mutate]
    );
}
