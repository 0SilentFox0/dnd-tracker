import type { z } from 'zod';

import type { LightLevel } from '@/lib/constants/battle/light';
import type { mapTerrainSchema } from '@/lib/schemas/battle/battles';
import {
    applyTerrain,
    blockedSet,
    cellKey,
    gridOf,
    inBounds,
    occupiedBy,
} from '@/lib/utils/battle/grid';
import { withoutBaked } from '@/lib/utils/battle/map-art/baked-flags';
import type { BattleParticipant } from '@/types/battle';
import type {
    BattleMapConfig,
    MapLight,
    MapLook,
    MapMotion,
    TerrainCell,
    WeatherKind,
} from '@/types/battle/grid';

export type TerrainPaint = z.infer<typeof mapTerrainSchema>['terrain'];

export function parseKey(key: string) {
    const [x, y] = key.split(':').map(Number);

    return { x, y };
}

// "05:6" passes the key regex, but the engine and render look up canonical keys only
export const canonicalCells = (keys: string[]): string[] => [
    ...new Set(keys.map((k) => cellKey(parseKey(k)))),
];

export function applyWeather(
    map: BattleMapConfig,
    weather: WeatherKind | null
): BattleMapConfig {
    const { weather: _previous, ...rest } = map;

    return weather ? { ...rest, weather } : rest;
}

export function applyAmbientLight(
    map: BattleMapConfig,
    ambientLight: LightLevel | null
): BattleMapConfig {
    const { ambientLight: _previous, ...rest } = map;

    return ambientLight ? { ...rest, ambientLight } : rest;
}

export function applyLook(
    map: BattleMapConfig,
    look: MapLook | null
): BattleMapConfig {
    const { look: _previous, ...rest } = map;

    return look ? { ...rest, look } : rest;
}

export const applyLights = (
    map: BattleMapConfig,
    lights: MapLight[]
): BattleMapConfig => ({ ...map, lights });

export function applyGridOpacity(
    map: BattleMapConfig,
    opacity: number
): BattleMapConfig {
    return { ...map, opacity };
}

export function applyMotion(
    map: BattleMapConfig,
    motion: MapMotion | null
): BattleMapConfig {
    const { motion: _previous, ...rest } = map;

    return motion ? { ...rest, motion } : rest;
}

export function applyMoveColor(
    map: BattleMapConfig,
    color: string | null
): BattleMapConfig {
    const { moveColor: _previous, ...rest } = map;

    return color ? { ...rest, moveColor: color.toLowerCase() } : rest;
}

export function applyBackground(
    map: BattleMapConfig,
    url: string | null
): BattleMapConfig {
    // a new image has other alignment and none of the baked walls: reset to the default
    const {
        backgroundCols: _cols,
        backgroundRows: _rows,
        gridOffset: _offset,
        ...rest
    } = withoutBaked(map);

    return { ...rest, background: url };
}

export const isSpellCell = (c: TerrainCell | undefined) =>
    Boolean(
        c &&
        (c.zoneId ||
            c.obscured ||
            c.light ||
            c.blocksSight ||
            c.blocksFire ||
            c.cover ||
            c.seeThrough)
    );

export function applyTerrainCells(
    map: BattleMapConfig,
    participants: BattleParticipant[],
    cells: string[],
    terrain: NonNullable<TerrainPaint>,
    round: number
): { map: BattleMapConfig; kept: string[]; skipped: string[] } {
    const blocked = blockedSet(map);

    const occupied =
        terrain.kind === 'hazard' || terrain.kind === 'difficult'
            ? new Set<string>()
            : occupiedBy(participants, () => true, gridOf(map));

    const usable = (k: string) =>
        inBounds(map, parseKey(k)) && !blocked.has(k) && !occupied.has(k);

    const kept = cells.filter(usable);

    const skipped = cells.filter((k) => !usable(k));

    const value: TerrainCell = {
        kind: terrain.kind,
        ...(terrain.label && { label: terrain.label }),
        ...(terrain.kind === 'barrier' &&
            terrain.rounds !== undefined && {
                untilRound: round + terrain.rounds - 1,
            }),
        ...(terrain.kind === 'hazard' &&
            terrain.damage && { damage: terrain.damage }),
    };

    let painted = map;

    for (const k of kept) {
        const old = map.terrain?.[k];

        painted = applyTerrain(painted, [k], {
            ...value,
            ...(old?.zoneId && { zoneId: old.zoneId }),
            ...(old?.obscured && { obscured: true as const }),
            ...(old?.light && {
                light: old.light,
                ...(old.lightTier !== undefined && { lightTier: old.lightTier }),
            }),
            ...(old?.blocksSight && { blocksSight: true as const }),
            ...(old?.seeThrough && { seeThrough: true as const }),
            ...(old?.blocksFire && { blocksFire: true as const }),
            ...(old?.cover && { cover: old.cover }),
        });
    }

    return { map: painted, kept, skipped };
}
