import { mapLookOf } from './map-look';
import { lookFloorGrid } from './paint';

import { LOOK_LIGHT_PRESETS, LOOK_LIMITS } from '@/lib/constants/battle';
import { EMISSIVE_FLOOR_CODES } from '@/lib/constants/map-art/emissive-floors';
import { cellKey } from '@/lib/utils/battle/grid/geometry';
import type { BattleMapConfig, GridPoint, MapLight } from '@/types/battle-grid';

type LightsMap = Pick<
    BattleMapConfig,
    'cols' | 'rows' | 'look' | 'lights' | 'maze' | 'blocked'
>;

const EMISSIVE_COLOR = '#ff6a1f';

const EMISSIVE_INTENSITY = 0.7;

export const NO_LIGHTS: readonly MapLight[] = [];

type LightPresetId = keyof typeof LOOK_LIGHT_PRESETS;

const PRESET_IDS = Object.keys(LOOK_LIGHT_PRESETS) as LightPresetId[];

export const lightPresetOf = (
    l: Pick<MapLight, 'intensity' | 'flicker'>
): LightPresetId | undefined =>
    PRESET_IDS.find(
        (id) =>
            LOOK_LIGHT_PRESETS[id].intensity === l.intensity &&
            LOOK_LIGHT_PRESETS[id].flicker === l.flicker
    );

export const manualLightsOf = (map: LightsMap): readonly MapLight[] =>
    map.lights ?? mapLookOf(map)?.lights ?? NO_LIGHTS;

interface Entry {
    manual: LightsMap['lights'];
    cols: number;
    rows: number;
    blocked: LightsMap['blocked'];
    lights: readonly MapLight[];
}

const cache = new WeakMap<object, Entry>();

function emissiveLights(map: LightsMap): MapLight[] {
    const look = mapLookOf(map);

    if (!look) return [];

    const floorAt = lookFloorGrid(look);

    const blocked = map.blocked?.length ? new Set(map.blocked) : null;

    const cells: GridPoint[] = [];

    for (let y = 0; y < map.rows; y++)
        for (let x = 0; x < map.cols; x++)
            if (
                EMISSIVE_FLOOR_CODES.has(floorAt(x, y)) &&
                !blocked?.has(cellKey({ x, y }))
            )
                cells.push({ x, y });

    const stride = Math.max(1, Math.ceil(cells.length / LOOK_LIMITS.emissiveLights));

    return cells
        .filter((_, i) => i % stride === 0)
        .map((c) => ({
            x: c.x,
            y: c.y,
            radius: LOOK_LIMITS.emissiveLightRadius,
            color: EMISSIVE_COLOR,
            intensity: EMISSIVE_INTENSITY,
            flicker: 0,
        }));
}

/** Manual lamps (`map.lights`, else legacy `look.lights`) plus auto lights from emissive floor cells (lava). */
export function lightsOf(map: LightsMap): readonly MapLight[] {
    const look = mapLookOf(map);

    const key = look ?? map.lights;

    if (!key) return NO_LIGHTS;

    const hit = cache.get(key);

    if (
        hit &&
        hit.manual === map.lights &&
        hit.cols === map.cols &&
        hit.rows === map.rows &&
        hit.blocked === map.blocked
    )
        return hit.lights;

    const lights = [...manualLightsOf(map), ...emissiveLights(map)];

    cache.set(key, {
        manual: map.lights,
        cols: map.cols,
        rows: map.rows,
        blocked: map.blocked,
        lights,
    });

    return lights;
}
