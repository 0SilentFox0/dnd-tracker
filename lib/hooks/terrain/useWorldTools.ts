'use client';

import { useCallback, useRef, useState } from 'react';

import {
    type GroundChannel,
    type WaterChannel,
    type WorldFxChannel,
} from '@/lib/constants/terrain/world-channels';
import { clamp } from '@/lib/utils/common/clamp';
import type { ObjectChoice } from '@/lib/utils/terrain/world/object-types';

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
    land: ObjectChoice;
    sea: ObjectChoice;
    /** Size of a placed object relative to its catalog size. */
    objectScale: number;
    eraseSymbols: boolean;
    eraseNature: boolean;
    labelKind?: 'region' | 'area' | 'sea' | 'city';
    labelSize?: 'S' | 'M' | 'L';
    labelText?: string;
}

export interface WorldBrushRange {
    min: number;
    max: number;
    initial: number;
}

/** Brush radius range in scene units, relative to the map's long edge and independent of the world scale. */
export function worldBrushRange(sceneSize: { w: number; h: number }): WorldBrushRange {
    const long = Math.max(sceneSize.w, sceneSize.h, 1);

    return { min: long / 400, max: long / 12, initial: long / 60 };
}

export const OBJECT_SCALE_RANGE = { min: 0.2, max: 3 } as const;

export function useWorldTools(sceneSize: { w: number; h: number }) {
    const [state, setState] = useState<WorldToolsState>(() => ({
        size: worldBrushRange(sceneSize).initial,
        density: 0.7,
        shape: 'land',
        ground: 'desert',
        water: 'shallow',
        waterErase: false,
        fx: 'blizzard',
        fxErase: false,
        land: { type: 'forest', pick: 'brush' },
        sea: { type: 'ship', pick: 'random' },
        objectScale: 1,
        eraseSymbols: true,
        eraseNature: true,
    }));

    // Pointer tools read the latest value synchronously, between renders.
    const ref = useRef(state);

    const set = useCallback(
        (patch: Partial<WorldToolsState>) => {
            const prev = ref.current;

            const next = { ...prev, ...patch };

            const range = worldBrushRange(sceneSize);

            next.size = clamp(next.size, range.min, range.max);
            next.objectScale = clamp(next.objectScale, OBJECT_SCALE_RANGE.min, OBJECT_SCALE_RANGE.max);
            next.density = clamp(next.density, 0.05, 1);

            ref.current = next;
            setState(next);
        },
        [sceneSize]
    );

    return { state, set, ref };
}
