'use client';

import { useCallback, useMemo } from 'react';

import type { LightLevel } from '@/lib/constants/battle/light';
import { usePaletteToggle } from '@/lib/hooks/battle/map-tools/dm-tools/usePaletteToggle';
import type { MapLightData } from '@/types/api';

export interface MapLightTool {
    active: boolean;
    toggle(): void;
    close(): void;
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

    const { active, toggle, close } = usePaletteToggle();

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
            active,
            toggle,
            close,
            current,
            gridOpacity,
            pending: isPending,
            choose,
            setGridOpacity,
        }),
        [
            active,
            toggle,
            close,
            current,
            gridOpacity,
            isPending,
            choose,
            setGridOpacity,
        ]
    );

    return isDM ? tool : null;
}
