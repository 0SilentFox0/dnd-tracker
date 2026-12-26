import {
    cellKey,
    gridOf,
    parseCellKey,
} from '@/lib/utils/battle/grid/geometry';
import { playableBounds } from '@/lib/utils/battle/grid/grid-window';
import { edgeCellsOf } from '@/lib/utils/battle/grid/obstacles/edge-keys';
import type {
    BattleMapConfig,
    GridPoint,
    TerrainCell,
} from '@/types/battle/grid';

const RIM = [-1, 0, 1];

const NO_ZONES: ReadonlySet<string> = new Set();

interface Known {
    /** Out of the fog, or remembered */
    cells: ReadonlySet<string>;
    /** What stands in the way is known one cell further: the fog brush leaves the walls of an opened room under the fog */
    rim: boolean;
    /** Spell zones that stay wherever they are */
    keepZones?: ReadonlySet<string>;
}

/** Asked per key in the way: a set of the whole rim would cost more than the map on a large field */
const isAtRim = (cells: ReadonlySet<string>, { x, y }: GridPoint): boolean =>
    RIM.some((dy) =>
        RIM.some((dx) => cells.has(cellKey({ x: x + dx, y: y + dy })))
    );

/** The same list when nothing falls out, so that the layers memoised on it stay */
function kept(
    list: string[] | undefined,
    keep: (key: string) => boolean
): string[] | undefined {
    const rest = list?.filter(keep);

    return rest?.length === list?.length ? list : rest;
}

function keptRecord<T>(
    record: Record<string, T> | undefined,
    keep: (key: string, value: T) => boolean
): Record<string, T> | undefined {
    if (!record) return record;

    const all = Object.entries(record);

    const rest = all.filter(([key, value]) => keep(key, value));

    return rest.length === all.length ? record : Object.fromEntries(rest);
}

const standsInTheWay = ({ kind }: TerrainCell) =>
    kind === 'wall' || kind === 'barrier';

/**
 * The map as somebody knows it who sees only `cells`: whatever lies further looks like free ground,
 * and a step into it is refused by the server, as a step onto a hidden enemy is.
 */
export function knownMap(
    map: BattleMapConfig,
    { cells, rim, keepZones = NO_ZONES }: Known
): BattleMapConfig {
    const grid = gridOf(map);

    // the void around the field is no secret: a phone fits the map to what is left of it
    const { x: left, y: top, cols, rows } = playableBounds(map);

    const inField = (key: string) => {
        const { x, y } = parseCellKey(key);

        return x >= left && y >= top && x < left + cols && y < top + rows;
    };

    const isNear = (key: string) =>
        cells.has(key) || (rim && isAtRim(cells, parseCellKey(key)));

    const isStandKnown = (key: string) => isNear(key) || !inField(key);

    const isEdgeKnown = (edge: string) =>
        edgeCellsOf(grid, edge).some((cell) => cells.has(cellKey(cell)));

    const known = {
        blocked: kept(map.blocked, isStandKnown),
        sightBlocked: kept(map.sightBlocked, isStandKnown),
        walls: kept(map.walls, isEdgeKnown),
        bars: kept(map.bars, isEdgeKnown),
        doors: keptRecord(map.doors, isEdgeKnown),
        terrain: keptRecord(
            map.terrain,
            (key, cell) =>
                (standsInTheWay(cell) ? isNear(key) : cells.has(key)) ||
                keepZones.has(cell.zoneId ?? '')
        ),
    };

    const changed = Object.entries(known).filter(
        ([field, value]) => value !== map[field as keyof typeof known]
    );

    return changed.length ? { ...map, ...Object.fromEntries(changed) } : map;
}
