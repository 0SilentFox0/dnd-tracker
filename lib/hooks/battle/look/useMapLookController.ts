'use client';

import { useMemo } from 'react';

import type { LookController } from './types';

import { mapLookOf } from '@/lib/utils/battle/look/map-look';
import type { MapLookData } from '@/types/api';
import type { BattleMapConfig, MapLight } from '@/types/battle-grid';

const NO_LIGHTS: readonly MapLight[] = [];

interface Mutation {
    mutate(data: MapLookData, options?: { onSettled?: () => void }): void;
    isPending: boolean;
}

export function useMapLookController({
    map,
    mutation: { mutate, isPending },
}: {
    map: BattleMapConfig | null;
    mutation: Mutation;
}): LookController {
    const look = map ? mapLookOf(map) : undefined;

    const lights = map?.lights ?? look?.lights ?? NO_LIGHTS;

    return useMemo(
        () => ({
            look,
            lights,
            pending: isPending,
            setLook: (next, onSettled) =>
                mutate({ look: next }, onSettled && { onSettled }),
            setLights: (next, onSettled) =>
                mutate({ lights: next }, onSettled && { onSettled }),
        }),
        [look, lights, isPending, mutate]
    );
}
