'use client';

import { useCallback, useRef, useState } from 'react';

import {
    type GroundChannel,
    type NatureBrush,
    refScale,
    type WaterChannel,
    type WorldFxChannel,
} from '@/lib/constants/terrain/world-channels';
import { clamp } from '@/lib/utils/common/clamp';

export interface WorldToolsState {
    /** Radius in scene units, shared by every world brush. */
    size: number;
    density: number;
    shape: 'land' | 'sea';
    /** `grass` erases every ground channel back to the base. */
    ground: GroundChannel | 'grass';
    water: WaterChannel;
    waterErase: boolean;
    fx: WorldFxChannel;
    fxErase: boolean;
    landStamp: NatureBrush | string;
    seaStamp: string;
    eraseSymbols: boolean;
    eraseNature: boolean;
}

export const WORLD_BRUSH_REF_RADIUS = { min: 3, max: 80, initial: 30 } as const;

export function useWorldTools(sceneSize: { w: number; h: number }) {
    const k = refScale(sceneSize);

    const [state, setState] = useState<WorldToolsState>(() => ({
        size: WORLD_BRUSH_REF_RADIUS.initial / k,
        density: 0.7,
        shape: 'land',
        ground: 'desert',
        water: 'shallow',
        waterErase: false,
        fx: 'blizzard',
        fxErase: false,
        landStamp: 'forest',
        seaStamp: '',
        eraseSymbols: true,
        eraseNature: true,
    }));

    // Pointer tools read the latest value synchronously, between renders.
    const ref = useRef(state);

    const set = useCallback(
        (patch: Partial<WorldToolsState>) => {
            const next = { ...ref.current, ...patch };

            next.size = clamp(next.size, WORLD_BRUSH_REF_RADIUS.min / k, WORLD_BRUSH_REF_RADIUS.max / k);
            next.density = clamp(next.density, 0.05, 1);

            ref.current = next;
            setState(next);
        },
        [k]
    );

    return { state, set, ref };
}
