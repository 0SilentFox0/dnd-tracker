'use client';

import { type Dispatch, type SetStateAction, useCallback } from 'react';

import { EDGES_STRIPPED_NOTICE } from './mapEditorNotices';

import {
    gridOf,
    type SetupTool,
} from '@/lib/utils/battle/grid';
import {
    MAP_MODE_REGISTRY,
    type MapModeDefinition,
    type MapModeKey,
} from '@/lib/utils/battle/modes';
import type { BattleMapConfig, GridKind } from '@/types/battle-grid';
import type { LogLine } from '@/types/text';

const MODE_KEYS = Object.keys(MAP_MODE_REGISTRY) as MapModeKey[];

const modeOf = (key: MapModeKey) =>
    MAP_MODE_REGISTRY[key] as MapModeDefinition<unknown>;

export const supportsGrid = (key: MapModeKey, grid: GridKind) =>
    modeOf(key).grids?.includes(grid) ?? true;

interface MapModesInput {
    map: BattleMapConfig;
    setMap: Dispatch<SetStateAction<BattleMapConfig>>;
    setTool: (tool: SetupTool | null) => void;
    setNotice: (notice: LogLine | null) => void;
}

export function useMapModes({ map, setMap, setTool, setNotice }: MapModesInput) {
    const setMode = useCallback(
        (key: MapModeKey, on: boolean) => {
            const mode = modeOf(key);

            if (on && !supportsGrid(key, gridOf(map))) return;

            // one mode per battle; in a mode, core walls/grates are not editable and disappear when it is enabled
            setMap((m) => {
                const { walls, bars, doors, ...base } = m;

                return mode.withConfig(
                    MODE_KEYS.reduce(
                        (acc, other) =>
                            other === key
                                ? acc
                                : modeOf(other).withConfig(acc, null),
                        on ? base : m
                    ),
                    on ? (mode.emptyConfig?.() ?? null) : null
                );
            });

            if (on) {
                setTool(null);
                setNotice(
                    map.walls?.length || map.bars?.length || map.doors
                        ? EDGES_STRIPPED_NOTICE
                        : null
                );
            }
        },
        [map, setMap, setTool, setNotice]
    );

    const setGridType = useCallback((kind: GridKind) => {
        setMap((m) => {
            if (gridOf(m) === kind) return m;

            const { walls, bars, doors, ...rest } = m;

            if (kind === 'square') return { ...rest, gridType: 'square' };

            return MODE_KEYS.reduce(
                (acc, key) => modeOf(key).withConfig(acc, null),
                { ...rest, gridType: 'hex' } as BattleMapConfig
            );
        });
        setTool(null);
        setNotice(null);
    }, [setMap, setTool, setNotice]);

    const activeMode =
        MODE_KEYS.find((key) => modeOf(key).configOf(map) !== null) ?? null;

    return { setMode, setGridType, activeMode };
}
