'use client';

import { useCallback, useRef, useState } from 'react';

import {
    type GroundChannel,
    type NatureBrush,
    refScale,
    type WaterChannel,
    type WorldFxChannel,
    type WorldScale,
} from '@/lib/constants/terrain/world-channels';
import { clamp } from '@/lib/utils/common/clamp';

export interface WorldToolsState {
    /** Radius in scene units, shared by every world brush. */
    size: number;
    /** Mirrors the scene's scale; `size` is clamped to the range of ref-px at this scale. */
    worldScale: WorldScale;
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
    const [state, setState] = useState<WorldToolsState>(() => ({
        size: WORLD_BRUSH_REF_RADIUS.initial / refScale(sceneSize),
        worldScale: 1,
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
            const prev = ref.current;

            const next = { ...prev, ...patch };

            const k = refScale(sceneSize, next.worldScale);

            // a scale change keeps the radius in ref-px, otherwise it jumps to the range edge
            if (patch.worldScale !== undefined && patch.size === undefined && patch.worldScale !== prev.worldScale) {
                next.size = (prev.size * refScale(sceneSize, prev.worldScale)) / k;
            }

            next.size = clamp(next.size, WORLD_BRUSH_REF_RADIUS.min / k, WORLD_BRUSH_REF_RADIUS.max / k);
            next.density = clamp(next.density, 0.05, 1);

            ref.current = next;
            setState(next);
        },
        [sceneSize]
    );

    return { state, set, ref };
}
