import { blockersFor, collides } from '@/lib/utils/terrain/buildings/collide';
import { buildingPolygon } from '@/lib/utils/terrain/buildings/geometry';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import { pointInPolygon } from '@/lib/utils/world/geometry';
import type { Building, TerrainScene } from '@/types/terrain';

export type BuildingDraft = Omit<Building, 'id' | 'x' | 'y' | 'w' | 'h' | 'r'> & {
    w?: number;
    h?: number;
    r: number;
};

export const DEFAULT_BUILDING_SIZE = {
    house: { w: 26, h: 18 },
    hall: { w: 44, h: 28 },
    tower: { w: 20, h: 20 },
    temple: { w: 40, h: 30 },
    dock: { w: 36, h: 12 },
    'wall-tower': { w: 18, h: 18 },
} as const;

const MIN_SIDE = 6;

export const ROTATION_STEP = Math.PI / 12;

const POS_STEP = 2;

const NUDGE_STEP = 4;

const NUDGE_RING = [0, 1, 2, 3];

export interface PlacementInput {
    from: { x: number; y: number };
    to: { x: number; y: number };
    draft: BuildingDraft;
    snap: boolean;
    id: string;
}

export type PlacementResult =
    | { ok: true; building: Building }
    | { ok: false; reason: 'collision' };

const REFERENCE_EDGE = 1024;

/** Default sizes are tuned for a 1024-unit scene; larger scenes get proportionally larger buildings. */
const sceneUnit = (scene: TerrainScene) => Math.max(1, Math.max(scene.size.w, scene.size.h) / REFERENCE_EDGE);

const snapTo = (v: number, step: number, on: boolean) => (on ? Math.round(v / step) * step : v);

export function resolvePlacement(
    input: PlacementInput,
    scene: TerrainScene,
    masks: MaskSet
): PlacementResult {
    const { from, to, draft, snap, id } = input;

    const u = sceneUnit(scene);

    const base = DEFAULT_BUILDING_SIZE[draft.kind ?? 'house'];

    const minSide = MIN_SIDE * u;

    const dragged = Math.hypot(to.x - from.x, to.y - from.y) > minSide;

    const w = draft.w ?? (dragged ? Math.max(minSide, Math.abs(to.x - from.x)) : base.w * u);

    const h = draft.h ?? (dragged ? Math.max(minSide, Math.abs(to.y - from.y)) : base.h * u);

    const cx = dragged ? (from.x + to.x) / 2 : from.x;

    const cy = dragged ? (from.y + to.y) / 2 : from.y;

    const blockers = blockersFor(scene, masks);

    const existing = scene.buildings ?? [];

    const r = snap ? Math.round(draft.r / ROTATION_STEP) * ROTATION_STEP : draft.r;

    const make = (x: number, y: number): Building => ({
        id,
        x: snapTo(x, POS_STEP * u, snap),
        y: snapTo(y, POS_STEP * u, snap),
        w,
        h,
        r,
        shape: draft.shape,
        roof: draft.roof,
        floors: draft.floors,
        kind: draft.kind,
    });

    for (const ring of NUDGE_RING) {
        const offsets: [number, number][] =
            ring === 0
                ? [[0, 0]]
                : [
                      [ring * NUDGE_STEP * u, 0],
                      [-ring * NUDGE_STEP * u, 0],
                      [0, ring * NUDGE_STEP * u],
                      [0, -ring * NUDGE_STEP * u],
                  ];

        for (const [dx, dy] of offsets) {
            const candidate = make(cx + dx, cy + dy);

            if (!collides(candidate, existing, blockers)) return { ok: true, building: candidate };
        }
    }

    return { ok: false, reason: 'collision' };
}

/** Topmost building under the point (later entries draw above earlier ones). */
export function findBuildingAt(buildings: readonly Building[], x: number, y: number): Building | null {
    for (let i = buildings.length - 1; i >= 0; i--) {
        if (pointInPolygon({ x, y }, buildingPolygon(buildings[i]))) return buildings[i];
    }

    return null;
}

/** Moves `building` to `(x, y)`; null when the new spot collides with anything else. */
export function resolveMove(
    building: Building,
    to: { x: number; y: number },
    snap: boolean,
    scene: TerrainScene,
    masks: MaskSet
): Building | null {
    const step = POS_STEP * sceneUnit(scene);

    const moved = { ...building, x: snapTo(to.x, step, snap), y: snapTo(to.y, step, snap) };

    return collides(moved, scene.buildings ?? [], blockersFor(scene, masks)) ? null : moved;
}
