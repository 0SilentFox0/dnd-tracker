'use client';

import { useCallback, useMemo } from 'react';

import type { LightLevel } from '@/lib/constants/battle-light';
import type { MapLightData } from '@/types/api';

export interface MapLightTool {
    current: LightLevel;
    gridOpacity: number;
    pending: boolean;
    choose(level: LightLevel): void;
    setGridOpacity(opacity: number): void;
}

export function useMapLightTool(args: {
    isDM: boolean;
    current: LightLevel | undefined;
    gridOpacity?: number;
    mutation: { mutate(data: MapLightData): void; isPending: boolean };
}): MapLightTool | null {
    const {
        isDM,
        current = 'bright',
        gridOpacity = 0.3,
        mutation: { mutate, isPending },
    } = args;

    const choose = useCallback(
        (level: LightLevel) => {
            if (level !== current)
                mutate({ ambientLight: level === 'bright' ? null : level });
        },
        [current, mutate]
    );

    const setGridOpacity = useCallback(
        (opacity: number) => {
            if (opacity !== gridOpacity) mutate({ opacity });
        },
        [gridOpacity, mutate]
    );

    const tool = useMemo(
        () => ({
            current,
            gridOpacity,
            pending: isPending,
            choose,
            setGridOpacity,
        }),
        [current, gridOpacity, isPending, choose, setGridOpacity]
    );

    return isDM ? tool : null;
}
