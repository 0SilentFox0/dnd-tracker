'use client';

import { useCallback, useMemo } from 'react';

import type { LightLevel } from '@/lib/constants/battle-light';
import type { MapLightData } from '@/types/api';

export interface MapLightTool {
    current: LightLevel;
    pending: boolean;
    choose(level: LightLevel): void;
}

export function useMapLightTool(args: {
    isDM: boolean;
    current: LightLevel | undefined;
    mutation: { mutate(data: MapLightData): void; isPending: boolean };
}): MapLightTool | null {
    const {
        isDM,
        current = 'bright',
        mutation: { mutate, isPending },
    } = args;

    const choose = useCallback(
        (level: LightLevel) => {
            if (level !== current)
                mutate({ ambientLight: level === 'bright' ? null : level });
        },
        [current, mutate]
    );

    const tool = useMemo(
        () => ({ current, pending: isPending, choose }),
        [current, isPending, choose]
    );

    return isDM ? tool : null;
}
