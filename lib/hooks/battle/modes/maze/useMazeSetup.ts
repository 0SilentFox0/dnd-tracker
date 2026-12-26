'use client';

import { useCallback, useState } from 'react';

import { MAZE_LIMITS } from '@/lib/constants/battle';
import { DEFAULT_MAP_LOOK } from '@/lib/utils/battle/look/default-look';
import {
    lookOf,
    type MazeSetupInput,
    mazeSetupMap,
} from '@/lib/utils/battle/modes/maze';
import { clamp } from '@/lib/utils/common/clamp';
import type { BattleMapConfig, MapLook } from '@/types/battle/grid';
import type { TextRef } from '@/types/text';

export type MazeSetupForm = Omit<MazeSetupInput, 'look'>;

export const DEFAULT_MAZE_SETUP: MazeSetupForm = {
    size: 20,
    shape: 'square',
    difficulty: 'medium',
    teleportPairs: 1,
    fogPatches: 2,
    lamps: { preset: 'torch', count: 4 },
    placeAll: false,
};

/** Lamp kind and fog are not readable back from a generated maze */
function setupOf(map: BattleMapConfig): MazeSetupForm {
    const { maze } = map;

    if (!maze?.walls) return DEFAULT_MAZE_SETUP;

    return {
        ...DEFAULT_MAZE_SETUP,
        size: map.cols,
        shape: maze.shape ?? DEFAULT_MAZE_SETUP.shape,
        difficulty: maze.difficulty,
        teleportPairs: maze.teleports.length,
        lamps: {
            ...DEFAULT_MAZE_SETUP.lamps,
            count: lookOf(maze).lights?.length ?? 0,
        },
    };
}

const randomSeed = () => parseInt(crypto.randomUUID().slice(0, 8), 16);

export function useMazeSetup({
    map,
    onChange,
}: {
    map: BattleMapConfig;
    onChange(next: BattleMapConfig): void;
}) {
    const [form, setForm] = useState(() => setupOf(map));

    const [error, setError] = useState<TextRef | null>(null);

    const look = map.maze ? lookOf(map.maze) : DEFAULT_MAP_LOOK;

    // a generated maze keeps the flag itself: a reopened map must show and keep it
    const placeAll = map.maze ? !!map.maze.placeAll : !!form.placeAll;

    const generate = useCallback(() => {
        const size = clamp(form.size, MAZE_LIMITS.minSide, MAZE_LIMITS.maxSide);

        const next = mazeSetupMap(
            map,
            { ...form, size, look, placeAll },
            randomSeed()
        );

        if ('error' in next) return setError({ message: next.error });

        setError(null);
        onChange(next);
    }, [map, form, look, placeAll, onChange]);

    const setLook = useCallback(
        (patch: Partial<MapLook>) => {
            if (!map.maze) return;

            onChange({
                ...map,
                maze: { ...map.maze, look: { ...look, ...patch } },
            });
        },
        [map, look, onChange]
    );

    const fillAll = useCallback(
        () => setLook({ paint: undefined, zones: [] }),
        [setLook]
    );

    const nothingToFill = !look.paint && !look.zones?.length;

    const setPlaceAll = useCallback(
        (placeAll: boolean) => {
            setForm((f) => ({ ...f, placeAll }));

            if (map.maze) onChange({ ...map, maze: { ...map.maze, placeAll } });
        },
        [map, onChange]
    );

    return {
        form: { ...form, placeAll },
        setForm,
        look,
        setLook,
        fillAll,
        nothingToFill,
        generate,
        setPlaceAll,
        error,
    };
}
