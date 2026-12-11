'use client';

import { useCallback, useMemo } from 'react';

import { type MazeCellStroke, useMazeCellStroke } from './useMazeCellStroke';
import {
    IDLE_MAZE_TOOL,
    type MazeBrush,
    type MazeToolState,
    type MazeToolStateValue,
} from './useMazeToolState';

import { MAZE_LIGHT_PRESETS, MAZE_LIMITS } from '@/lib/constants/battle';
import { samePoint } from '@/lib/utils/battle/grid';
import { lookOf } from '@/lib/utils/battle/modes/maze';
import {
    paintCells,
    paintRect,
} from '@/lib/utils/battle/modes/maze/look-paint';
import type { MazeActionData } from '@/types/api';
import type {
    GridPoint,
    MazeConfig,
    MazeLight,
    MazeLook,
} from '@/types/battle-grid';

export type MazeLightPresetId = keyof typeof MAZE_LIGHT_PRESETS;

export type MazeLightParams = Omit<MazeLight, 'x' | 'y'>;

export interface MazeLookTools {
    current: MazeLook;
    brush: MazeBrush;
    floor: number;
    stroke: MazeCellStroke;
    zoneFrom: GridPoint | null;
    setBrush(brush: MazeBrush): void;
    pickFloor(code: number): void;
    pickWall(id: string): void;
    reset(): void;
    clickZone(p: GridPoint): void;
    clickLight(p: GridPoint): void;
    light: {
        params: MazeLightParams;
        preset: MazeLightPresetId | null;
        selectPreset(id: MazeLightPresetId): void;
        set(patch: Partial<Pick<MazeLightParams, 'radius' | 'color'>>): void;
    };
}

type Send = (data: MazeActionData, onSettled?: () => void) => void;

const PRESET_IDS = Object.keys(MAZE_LIGHT_PRESETS) as MazeLightPresetId[];

export function useMazeLook({
    maze,
    grid,
    toolState: { state, patch },
    send,
}: {
    maze: MazeConfig | null;
    grid: { cols: number; rows: number };
    toolState: MazeToolState;
    send: Send;
}): MazeLookTools {
    const current = useMemo(() => lookOf(maze ?? {}), [maze]);

    const { paint, pendingLight, zoneFrom } = state;

    const params: MazeLightParams = pendingLight ?? MAZE_LIGHT_PRESETS.torch;

    const open = useCallback(
        (next: Partial<MazeToolStateValue>) =>
            patch({ ...IDLE_MAZE_TOOL, paint, pendingLight, ...next }),
        [patch, paint, pendingLight]
    );

    const stroke = useMazeCellStroke(
        useCallback(
            (cells, onSettled) =>
                send(
                    {
                        op: 'look',
                        look: paintCells(current, cells, paint.floor, grid),
                    },
                    onSettled
                ),
            [send, current, paint.floor, grid]
        )
    );

    const setBrush = useCallback(
        (brush: MazeBrush) =>
            open({ tool: 'paint', paint: { ...paint, brush } }),
        [open, paint]
    );

    const pickFloor = useCallback(
        (floor: number) => {
            if (paint.brush === 'all')
                send({
                    op: 'look',
                    look: { ...current, floor, paint: undefined, zones: [] },
                });

            open({ tool: 'paint', paint: { ...paint, floor } });
        },
        [send, current, open, paint]
    );

    const pickWall = useCallback(
        (wall: string) =>
            send({ op: 'look', look: { ...current, wall, zones: [] } }),
        [send, current]
    );

    const reset = useCallback(() => send({ op: 'look', look: null }), [send]);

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

            send({
                op: 'look',
                look: paintRect(current, rect, paint.floor, grid),
            });
            patch({ zoneFrom: null });
        },
        [paint, zoneFrom, send, current, grid, patch]
    );

    const clickLight = useCallback(
        (p: GridPoint) => {
            if (!pendingLight) return;

            const lights = current.lights ?? [];

            const without = lights.filter((l) => !samePoint(l, p));

            send({
                op: 'look',
                look: {
                    ...current,
                    lights:
                        without.length < lights.length
                            ? without
                            : [...lights, { ...pendingLight, ...p }].slice(
                                  -MAZE_LIMITS.lookLights
                              ),
                },
            });
        },
        [pendingLight, current, send]
    );

    const light = useMemo(
        () => ({
            params,
            preset:
                state.tool === 'light'
                    ? (PRESET_IDS.find(
                          (id) =>
                              MAZE_LIGHT_PRESETS[id].intensity ===
                                  params.intensity &&
                              MAZE_LIGHT_PRESETS[id].flicker === params.flicker
                      ) ?? null)
                    : null,
            selectPreset: (id: MazeLightPresetId) =>
                open({ tool: 'light', pendingLight: { ...MAZE_LIGHT_PRESETS[id] } }),
            set: (next: Partial<Pick<MazeLightParams, 'radius' | 'color'>>) =>
                open({ tool: 'light', pendingLight: { ...params, ...next } }),
        }),
        [params, state.tool, open]
    );

    return useMemo(
        () => ({
            current,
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
