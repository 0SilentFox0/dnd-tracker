import { CELL_PX } from '@/lib/constants/terrain/battle-size';
import { LEGACY_FLOOR_TO_MATERIAL } from '@/lib/constants/terrain/materials/battle';
import { LEGACY_STAMP_PREFIX } from '@/lib/constants/terrain/stamps';
import { cellCenter, mapSize } from '@/lib/utils/battle/grid/layout';
import { decodeFloors } from '@/lib/utils/battle/map-art/floors';
import { stampCells } from '@/lib/utils/battle/map-art/stamps/cells';
import { CHUNK_SIDE, parseChunkKey } from '@/lib/utils/battle/map-storage/chunk-key';
import { orderedStamps } from '@/lib/utils/canvas/map-art/paint-stamps';
import { hexCellPolygon, insideConvex } from '@/lib/utils/terrain/battle-coverage';
import { createMaskSet, type MaskSet } from '@/lib/utils/terrain/mask/layers';
import { emptyScene } from '@/lib/utils/terrain/scene';
import type { GridKind } from '@/types/battle/grid';
import type { MapArtScene } from '@/types/maps/battle-map';
import type { MaterialId, TerrainScene, TerrainStamp } from '@/types/maps/terrain';

const MAX_MATERIALS = 16;

const SOFT_RAMP = [170, 85];

const FALLBACK_BASE: MaterialId = 'stone';

export interface ConvertMap {
    cols: number;
    rows: number;
    grid: GridKind;
}

export function cellMaterials(scene: MapArtScene, map: ConvertMap): (MaterialId | null)[] {
    const cells: (MaterialId | null)[] = new Array(map.cols * map.rows).fill(null);

    for (const [key, chunk] of Object.entries(decodeFloors(scene.floors))) {
        const at = parseChunkKey(key);

        if (!at) continue;

        for (let i = 0; i < chunk.length; i++) {
            const code = chunk[i];

            if (!code) continue;

            const x = at.cx * CHUNK_SIDE + (i % CHUNK_SIDE);

            const y = at.cy * CHUNK_SIDE + Math.floor(i / CHUNK_SIDE);

            if (x >= map.cols || y >= map.rows) continue;

            cells[y * map.cols + x] = LEGACY_FLOOR_TO_MATERIAL[String(code)] ?? null;
        }
    }

    return cells;
}

function paintCell(set: MaskSet, mi: number, cx: number, cy: number, value: number): void {
    const mask = set.data[mi >> 2];

    const ch = mi & 3;

    for (let y = cy * CELL_PX; y < (cy + 1) * CELL_PX; y++)
        for (let x = cx * CELL_PX; x < (cx + 1) * CELL_PX; x++) {
            const i = (y * set.w + x) * 4 + ch;

            mask[i] = Math.max(mask[i], value);
        }
}

function paintHexCell(set: MaskSet, mi: number, map: ConvertMap, cx: number, cy: number, value: number): void {
    const mask = set.data[mi >> 2];

    const ch = mi & 3;

    const poly = hexCellPolygon(set, map, cx, cy);

    const x0 = Math.max(0, Math.floor(Math.min(...poly.map((p) => p.x))));

    const x1 = Math.min(set.w - 1, Math.ceil(Math.max(...poly.map((p) => p.x))));

    const y0 = Math.max(0, Math.floor(Math.min(...poly.map((p) => p.y))));

    const y1 = Math.min(set.h - 1, Math.ceil(Math.max(...poly.map((p) => p.y))));

    for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
            if (!insideConvex(poly, x + 0.5, y + 0.5)) continue;

            const i = (y * set.w + x) * 4 + ch;

            mask[i] = Math.max(mask[i], value);
        }
}

function bleed(set: MaskSet, mi: number, cx: number, cy: number, dx: number, dy: number): void {
    const mask = set.data[mi >> 2];

    const ch = mi & 3;

    for (let d = 0; d < SOFT_RAMP.length; d++)
        for (let t = 0; t < CELL_PX; t++) {
            const x = dx === 0 ? cx * CELL_PX + t : dx > 0 ? (cx + 1) * CELL_PX + d : cx * CELL_PX - 1 - d;

            const y = dy === 0 ? cy * CELL_PX + t : dy > 0 ? (cy + 1) * CELL_PX + d : cy * CELL_PX - 1 - d;

            const i = (y * set.w + x) * 4 + ch;

            mask[i] = Math.max(mask[i], SOFT_RAMP[d]);
        }
}

const NEIGHBORS: readonly [number, number][] = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
];

/** Most common material becomes the base, the next ones (up to the mask budget) become painted layers. */
export function rankMaterials(
    cells: readonly (MaterialId | null)[],
    fallback: MaterialId
): { base: MaterialId; materials: MaterialId[] } {
    const counts = new Map<MaterialId, number>();

    for (const id of cells) if (id) counts.set(id, (counts.get(id) ?? 0) + 1);

    const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);

    return { base: ranked[0] ?? fallback, materials: ranked.slice(1, 1 + MAX_MATERIALS) };
}

/** `fallback` is the ground of a scene that has no floor at all. */
export function fromMapArtScene(
    scene: MapArtScene,
    map: ConvertMap,
    fallback: MaterialId = FALLBACK_BASE
): { scene: TerrainScene; masks: MaskSet } {
    const { cols, rows } = map;

    const cells = cellMaterials(scene, map);

    const { base, materials } = rankMaterials(cells, fallback);

    const out = emptyScene('battle', { w: cols * CELL_PX, h: rows * CELL_PX }, 'color', 1, base);

    out.materials = materials;

    const masks = createMaskSet(cols * CELL_PX, rows * CELL_PX, Math.ceil(materials.length / 4));

    const slot = new Map(materials.map((id, i) => [id, i]));

    const idAt = (x: number, y: number): MaterialId | null | undefined =>
        x < 0 || y < 0 || x >= cols || y >= rows ? undefined : cells[y * cols + x];

    for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++) {
            const id = cells[y * cols + x];

            const mi = id ? slot.get(id) : undefined;

            if (mi === undefined) continue;

            if (map.grid === 'hex') {
                paintHexCell(masks, mi, map, x, y, 255);

                continue;
            }

            paintCell(masks, mi, x, y, 255);

            if (scene.hardEdges) continue;

            for (const [dx, dy] of NEIGHBORS) {
                const n = idAt(x + dx, y + dy);

                if (n !== undefined && n !== id) bleed(masks, mi, x, y, dx, dy);
            }
        }

    const battle = out.battle;

    if (!battle) throw new Error('battle scene expected');

    battle.walls = { ...scene.walls };

    battle.openings = { ...scene.openings };

    battle.lights = scene.lights.map((l) => ({ ...l }));

    battle.ambient = { ...scene.ambient };

    const dims = { cols, rows, gridType: map.grid };

    const { blocked, sight } = stampCells(scene.stamps, dims);

    for (const key of Object.keys(scene.blocked)) battle.cellOverrides[key] = 'obstacle';

    for (const key of blocked)
        battle.cellOverrides[key] = sight.has(key) ? 'pillar-rock' : 'obstacle';

    const { width, height } = mapSize({ cols, rows }, map.grid);

    const blockedStamps = Object.entries(scene.blocked).flatMap(([key, sprite]): TerrainStamp[] => {
        const [cx, cy] = key.split(':').map(Number);

        if (!sprite || !Number.isFinite(cx) || !Number.isFinite(cy)) return [];

        const center = cellCenter({ x: cx, y: cy }, map.grid);

        return [
            {
                t: `${LEGACY_STAMP_PREFIX}${sprite}`,
                v: 0,
                x: (center.x / width) * out.size.w,
                y: (center.y / height) * out.size.h,
                s: 1,
                r: 0,
            },
        ];
    });

    const objects = (['decal', 'object', 'canopy'] as const)
        .flatMap((layer) => orderedStamps(scene.stamps, layer))
        .map(
            ({ s }): TerrainStamp => ({
                t: `${LEGACY_STAMP_PREFIX}${s.asset}`,
                v: 0,
                x: (s.x / width) * out.size.w,
                y: (s.y / height) * out.size.h,
                s: s.scale,
                r: (s.rot * Math.PI) / 180,
                ...(s.flip && { f: true as const }),
            })
        );

    out.stamps = [...blockedStamps, ...objects];

    return { scene: out, masks };
}

/** Maps converted before 2026-12-25 keep the turns of their objects in degrees; one in radians never makes a full circle. */
export function mendTurns(scene: TerrainScene): TerrainScene {
    const inDegrees = ({ t, r }: TerrainStamp) => t.startsWith(LEGACY_STAMP_PREFIX) && r >= 2 * Math.PI;

    if (!scene.stamps.some(inDegrees)) return scene;

    return { ...scene, stamps: scene.stamps.map((s) => (inDegrees(s) ? { ...s, r: (s.r * Math.PI) / 180 } : s)) };
}
