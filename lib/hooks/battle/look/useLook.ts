'use client';

import { useCallback, useMemo } from 'react';

import type {
    LookBrush,
    LookController,
    LookLightParams,
    LookLightPresetId,
    LookTools,
    LookToolState,
} from './types';
import { useLookStroke } from './useLookStroke';

import { LOOK_LIGHT_PRESETS, LOOK_LIMITS } from '@/lib/constants/battle';
import { samePoint } from '@/lib/utils/battle/grid';
import { DEFAULT_MAP_LOOK } from '@/lib/utils/battle/look/default-look';
import { paintCells, paintRect } from '@/lib/utils/battle/look/paint';
import type { GridPoint } from '@/types/battle-grid';

const PRESET_IDS = Object.keys(LOOK_LIGHT_PRESETS) as LookLightPresetId[];

export function useLook({
    controller,
    grid,
    toolState: { state, open, patch },
}: {
    controller: LookController;
    grid: { cols: number; rows: number };
    toolState: LookToolState;
}): LookTools {
    const { look, lights, setLook, setLights } = controller;

    const current = look ?? DEFAULT_MAP_LOOK;

    const { paint, pendingLight, zoneFrom } = state;

    const params: LookLightParams = pendingLight ?? LOOK_LIGHT_PRESETS.torch;

    const stroke = useLookStroke(
        useCallback(
            (cells, onSettled) =>
                setLook(
                    paintCells(current, cells, paint.floor, grid),
                    onSettled
                ),
            [setLook, current, paint.floor, grid]
        )
    );

    const setBrush = useCallback(
        (brush: LookBrush) => open({ tool: 'paint', paint: { ...paint, brush } }),
        [open, paint]
    );

    const pickFloor = useCallback(
        (floor: number) => {
            if (paint.brush === 'all')
                setLook({ ...current, floor, paint: undefined, zones: [] });

            open({ tool: 'paint', paint: { ...paint, floor } });
        },
        [setLook, current, open, paint]
    );

    const pickWall = useCallback(
        (wall: string) => setLook({ ...current, wall, zones: [] }),
        [setLook, current]
    );

    const reset = useCallback(() => setLook(null), [setLook]);

    const clickZone = useCallback(
        (p: GridPoint) => {
            if (paint.brush !== 'zone') return;

            if (!zoneFrom) {
                patch({ zoneFrom: p });

                return;
            }

            const rect = {
                x: Math.min(zoneFrom.x, p.x),
                y: Math.min(zoneFrom.y, p.y),
                w: Math.abs(zoneFrom.x - p.x) + 1,
                h: Math.abs(zoneFrom.y - p.y) + 1,
            };

            setLook(paintRect(current, rect, paint.floor, grid));
            patch({ zoneFrom: null });
        },
        [paint, zoneFrom, setLook, current, grid, patch]
    );

    const clickLight = useCallback(
        (p: GridPoint) => {
            if (!pendingLight) return;

            const without = lights.filter((l) => !samePoint(l, p));

            setLights(
                without.length < lights.length
                    ? without
                    : [...lights, { ...pendingLight, ...p }].slice(
                          -LOOK_LIMITS.lookLights
                      )
            );
        },
        [pendingLight, lights, setLights]
    );

    const light = useMemo(
        () => ({
            params,
            preset:
                state.tool === 'light'
                    ? (PRESET_IDS.find(
                          (id) =>
                              LOOK_LIGHT_PRESETS[id].intensity ===
                                  params.intensity &&
                              LOOK_LIGHT_PRESETS[id].flicker === params.flicker
                      ) ?? null)
                    : null,
            selectPreset: (id: LookLightPresetId) =>
                open({
                    tool: 'light',
                    pendingLight: { ...LOOK_LIGHT_PRESETS[id] },
                }),
            set: (next: Partial<Pick<LookLightParams, 'radius' | 'color'>>) =>
                open({ tool: 'light', pendingLight: { ...params, ...next } }),
        }),
        [params, state.tool, open]
    );

    return useMemo(
        () => ({
            current,
            lights,
            brush: paint.brush,
            floor: paint.floor,
            stroke,
            zoneFrom,
            setBrush,
            pickFloor,
            pickWall,
            reset,
            clickZone,
            clickLight,
            light,
        }),
        [
            current,
            lights,
            paint,
            stroke,
            zoneFrom,
            setBrush,
            pickFloor,
            pickWall,
            reset,
            clickZone,
            clickLight,
            light,
        ]
    );
}
