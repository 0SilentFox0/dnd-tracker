'use client';

import { useCallback, useRef, useState } from 'react';

import { refScale, type WorldBrushId } from '@/lib/constants/terrain/world-channels';
import { clamp } from '@/lib/utils/common/clamp';

export interface WorldBrushState {
    brush: WorldBrushId;
    erase: boolean;
    /** Radius in scene units. */
    size: number;
    density: number;
}

export const WORLD_BRUSH_REF_RADIUS = { min: 3, max: 80, initial: 30 } as const;

export function useWorldBrush(sceneSize: { w: number; h: number }) {
    const k = refScale(sceneSize);

    const [state, setState] = useState<WorldBrushState>(() => ({
        brush: 'land',
        erase: false,
        size: WORLD_BRUSH_REF_RADIUS.initial / k,
        density: 0.7,
    }));

    // The pointer tool reads the latest value synchronously, between renders.
    const ref = useRef(state);

    const set = useCallback(
        (patch: Partial<WorldBrushState>) => {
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
