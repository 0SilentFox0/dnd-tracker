import type { LightLevel } from '@/lib/constants/battle-light';
import {
    footprintDistance,
    gridOf,
    parseCellKey,
} from '@/lib/utils/battle/grid/geometry';
import type { BattleMapConfig, GridPoint } from '@/types/battle-grid';

export interface LightEmitter {
    cells: GridPoint[];
    /** Bright radius in feet; dim light extends `dim` feet further. */
    bright: number;
    dim: number;
}

/** The cells the lamps of the map reach, walls already counted; they turn darkness into dim light */
export interface LampLight {
    lit: ReadonlySet<string>;
}

export type LightSource = LightEmitter | LampLight;

export interface LightReading {
    level: LightLevel;
    magical: boolean;
}

const RANK: Record<LightLevel, number> = { darkness: 0, dim: 1, bright: 2 };

const brighter = (a: LightLevel, b: LightLevel): LightLevel =>
    RANK[a] >= RANK[b] ? a : b;

export function lightAt(
    map:
        | Pick<BattleMapConfig, 'terrain' | 'gridType' | 'ambientLight'>
        | null
        | undefined,
    sources: readonly LightSource[],
    key: string,
    cellFeet: number
): LightReading {
    const zone = map?.terrain?.[key]?.light;

    if (zone === 'darkness') return { level: 'darkness', magical: true };

    let level: LightLevel = map?.ambientLight ?? 'bright';

    if (zone) level = brighter(level, zone);

    if (sources.length === 0 || level === 'bright')
        return { level, magical: false };

    const point = parseCellKey(key);

    const grid = gridOf(map);

    for (const e of sources) {
        if ('lit' in e) {
            if (e.lit.has(key)) level = brighter(level, 'dim');

            continue;
        }

        const feet = footprintDistance(e.cells, [point], grid) * cellFeet;

        if (e.bright > 0 && feet <= e.bright)
            return { level: 'bright', magical: false };

        if (feet <= e.bright + e.dim) level = brighter(level, 'dim');
    }

    return { level, magical: false };
}
