'use client';

import { useCallback, useMemo } from 'react';

import { usePaletteToggle } from '@/lib/hooks/battle/map-tools/dm-tools/usePaletteToggle';
import type { MapMoveColorData } from '@/types/api';

export interface MapMoveColorTool {
    active: boolean;
    toggle(): void;
    close(): void;
    current: string | null;
    pending: boolean;
    choose(color: string | null): void;
}

export function useMapMoveColorTool(args: {
    isDM: boolean;
    current: string | null;
    mutation: { mutate(data: MapMoveColorData): void; isPending: boolean };
}): MapMoveColorTool | null {
    const {
        isDM,
        current,
        mutation: { mutate, isPending },
    } = args;

    const { active, toggle, close } = usePaletteToggle();

    const choose = useCallback(
        (color: string | null) => {
            if (color !== current) mutate({ moveColor: color });
        },
        [current, mutate]
    );

    const tool = useMemo(
        () => ({ active, toggle, close, current, pending: isPending, choose }),
        [active, toggle, close, current, isPending, choose]
    );

    return isDM ? tool : null;
}
