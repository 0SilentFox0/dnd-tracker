import { DEFAULT_ART } from '@/lib/constants/map-art/materials';
import { gridOf, parseCellKey } from '@/lib/utils/battle/grid/geometry';
import { mapSize } from '@/lib/utils/battle/grid/layout';
import { edgeCellsOf, edgeOnGrid } from '@/lib/utils/battle/grid/obstacles/edge-keys';
import { darknessOf, mapLightsToArtLights } from '@/lib/utils/battle/map-art/dynamic-light';
import { decodeFloors, encodeFloors } from '@/lib/utils/battle/map-art/floors';
import { CHUNK_SIDE } from '@/lib/utils/battle/map-storage/chunk-key';
import type { BattleMapConfig, GridKind } from '@/types/battle/grid';
import type { MapArtScene } from '@/types/maps/battle-map';

const DEFAULT_AMBIENT_TINT = '#000000';

export type MapDims = Pick<BattleMapConfig, 'cols' | 'rows' | 'gridType'>;

export function emptyScene(): MapArtScene {
    return {
        v: 1,
        floors: {},
        walls: {},
        openings: {},
        blocked: {},
        lights: [],
        ambient: { tint: DEFAULT_AMBIENT_TINT, darkness: 0 },
        stamps: [],
    };
}

export function hasSceneContent(scene: MapArtScene): boolean {
    return (
        Object.keys(scene.floors).length > 0 ||
        Object.keys(scene.walls).length > 0 ||
        Object.keys(scene.openings).length > 0 ||
        Object.keys(scene.blocked).length > 0 ||
        scene.lights.length > 0 ||
        scene.stamps.length > 0 ||
        scene.ambient.darkness > 0 ||
        scene.ambient.tint !== DEFAULT_AMBIENT_TINT ||
        scene.hardEdges === true ||
        scene.wallThickness !== undefined
    );
}

export type SceneSource = Pick<
    BattleMapConfig,
    'gridType' | 'walls' | 'bars' | 'doors' | 'blocked' | 'lights' | 'look' | 'ambientLight'
>;

/** What the map already has, as art: saving the art writes all of it back, so anything left out here is lost. */
export function sceneFromMap(map: SceneSource): MapArtScene {
    const scene = emptyScene();

    scene.lights = mapLightsToArtLights(map);
    scene.ambient.darkness = darknessOf(map.ambientLight);

    for (const k of map.walls ?? []) scene.walls[k] = DEFAULT_ART.wall;

    for (const k of map.bars ?? []) {
        scene.walls[k] = DEFAULT_ART.wall;
        scene.openings[k] = { kind: 'bars', material: DEFAULT_ART.bars };
    }

    for (const [k, door] of Object.entries(map.doors ?? {})) {
        scene.walls[k] = DEFAULT_ART.wall;
        scene.openings[k] = {
            kind: 'door',
            material: DEFAULT_ART.door,
            ...(door.locked && { locked: true }),
            ...(door.open && { open: true }),
        };
    }

    for (const k of map.blocked ?? []) scene.blocked[k] = null;

    return scene;
}

function edgeInside(grid: GridKind, key: string, map: MapDims): boolean {
    if (!edgeOnGrid(grid, key)) return false;

    return edgeCellsOf(grid, key).every(
        (c) => c.x >= 0 && c.y >= 0 && c.x < map.cols && c.y < map.rows
    );
}

function pick<T>(
    rec: Record<string, T>,
    keep: (key: string) => boolean
): Record<string, T> {
    const entries = Object.entries(rec);

    const kept = entries.filter(([k]) => keep(k));

    return kept.length === entries.length ? rec : Object.fromEntries(kept);
}

export function clipScene(scene: MapArtScene, map: MapDims): MapArtScene {
    const grid = gridOf(map);

    const walls = pick(scene.walls, (k) => edgeInside(grid, k, map));

    const openings = pick(
        scene.openings,
        (k) => k in walls && edgeInside(grid, k, map)
    );

    const blocked = pick(scene.blocked, (k) => {
        const c = parseCellKey(k);

        return c.x >= 0 && c.y >= 0 && c.x < map.cols && c.y < map.rows;
    });

    const chunks = decodeFloors(scene.floors);

    let floorsChanged = false;

    for (const [key, cells] of Object.entries(chunks)) {
        const [cx, cy] = key.split(':').map(Number);

        let touched = false;

        for (let i = 0; i < cells.length; i++) {
            if (!cells[i]) continue;

            const x = cx * CHUNK_SIDE + (i % CHUNK_SIDE);

            const y = cy * CHUNK_SIDE + Math.floor(i / CHUNK_SIDE);

            if (x >= map.cols || y >= map.rows) {
                cells[i] = 0;
                touched = true;
            }
        }

        floorsChanged ||= touched;
    }

    const size = mapSize(map, grid);

    const lights = scene.lights.filter(
        (l) => l.x >= 0 && l.y >= 0 && l.x <= size.width && l.y <= size.height
    );

    const stamps = scene.stamps.filter(
        (s) => s.x >= 0 && s.y >= 0 && s.x <= size.width && s.y <= size.height
    );

    if (
        walls === scene.walls &&
        openings === scene.openings &&
        blocked === scene.blocked &&
        !floorsChanged &&
        lights.length === scene.lights.length &&
        stamps.length === scene.stamps.length
    )
        return scene;

    return {
        ...scene,
        floors: floorsChanged ? encodeFloors(chunks) : scene.floors,
        walls,
        openings,
        blocked,
        lights,
        stamps,
    };
}
