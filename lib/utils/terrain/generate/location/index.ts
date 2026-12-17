import { collides } from '@/lib/utils/terrain/buildings/collide';
import { buildingPolygon } from '@/lib/utils/terrain/buildings/geometry';
import { buildingForPlot, centerBuilding } from '@/lib/utils/terrain/generate/location/buildings';
import { dockCandidates } from '@/lib/utils/terrain/generate/location/docks';
import { distToPolyline, type Region } from '@/lib/utils/terrain/generate/location/geo';
import {
    KIND_PROFILE,
    type LocationKind,
    type LocationParams,
    mulberry,
    randomLocationParams,
    rrange,
} from '@/lib/utils/terrain/generate/location/params';
import { makePlots } from '@/lib/utils/terrain/generate/location/plots';
import { mainRoads, type RoadContext, secondaryRoads } from '@/lib/utils/terrain/generate/location/roads';
import { indexBuilding, indexPath, SpatialIndex } from '@/lib/utils/terrain/generate/location/spatial';
import { makeCoast, makeRiver, paintCoast } from '@/lib/utils/terrain/generate/location/water';
import { paintDab } from '@/lib/utils/terrain/mask/brush';
import { createMaskSet, type MaskSet } from '@/lib/utils/terrain/mask/layers';
import { rasterizePath } from '@/lib/utils/terrain/paths/rasterize';
import { emptyScene } from '@/lib/utils/terrain/scene';
import type { Building, TerrainPath, TerrainScene, TerrainStyle } from '@/types/terrain';

export { type LocationKind, type LocationParams, randomLocationParams } from '@/lib/utils/terrain/generate/location/params';

export const LOCATION_GROUND = ['plaza', 'garden', 'field', 'river', 'harbor-water'] as const;

const IDX = { plaza: 0, garden: 1, field: 2, river: 3, harbor: 4 } as const;

const MASK_EDGE = 1024;

/** All absolute dimensions are tuned for a scene whose long edge is this many world units. */
export const REFERENCE_EDGE = 1024;

const MARGIN = 3;

const WALL_W = 5;

export interface GenerateLocationInput {
    seed: number;
    size: { w: number; h: number };
    style: TerrainStyle;
    kind: LocationKind;
    params?: LocationParams;
}

type Generated = { scene: TerrainScene; masks: MaskSet };

/** Generates in a reference-sized space and scales the result, so density and line weights match at any scene size. */
export function generateLocation(input: GenerateLocationInput): Generated {
    const { size } = input;

    const u = Math.max(size.w, size.h) / REFERENCE_EDGE;

    if (u === 1) return generateAtReference(input);

    const out = generateAtReference({ ...input, size: { w: size.w / u, h: size.h / u } });

    out.scene.size = { w: size.w, h: size.h };

    for (const b of out.scene.buildings ?? []) {
        b.x *= u;
        b.y *= u;
        b.w *= u;
        b.h *= u;
    }

    for (const p of out.scene.paths) {
        p.pts = p.pts.map(([x, y]) => [x * u, y * u] as [number, number]);
        p.w *= u;
    }

    return out;
}

function generateAtReference({ seed, size, style, kind, params: given }: GenerateLocationInput): Generated {
    const params = given ?? randomLocationParams(seed, kind);

    const rng = mulberry(seed * 104729 + 7);

    const k = Math.min(1, MASK_EDGE / Math.max(size.w, size.h));

    const masks = createMaskSet(Math.max(1, Math.round(size.w * k)), Math.max(1, Math.round(size.h * k)), 2);

    const scene = emptyScene('location', size, style, seed, 'grass');

    scene.materials = [...LOCATION_GROUND];
    scene.buildings = [];

    const coast = params.coast ? makeCoast(size, params.coast, rng) : null;

    const inCoast = (x: number, y: number) => !!coast?.inWater(x, y);

    let cx = size.w / 2;

    let cy = size.h / 2;

    if (coast) {
        const shift = (coast.side === 'n' || coast.side === 's' ? size.h : size.w) * 0.1;

        cx += coast.side === 'w' ? shift : coast.side === 'e' ? -shift : 0;
        cy += coast.side === 'n' ? shift : coast.side === 's' ? -shift : 0;
    }

    const region: Region = {
        cx,
        cy,
        rx: Math.min((size.w / 2) * params.area, cx - 20, size.w - cx - 20),
        ry: Math.min((size.h / 2) * params.area, cy - 20, size.h - cy - 20),
    };

    if (coast) paintCoast(masks, IDX.harbor, size, coast);

    const riverW = Math.max(14, params.roadWidth * 3);

    const river = params.river ? makeRiver(size, rng, riverW, { x: cx, y: cy }) : null;

    if (river) {
        rasterizePath(masks, IDX.river, { pts: river.pts.map(([x, y]) => [x * k, y * k]), w: river.w * k });
        scene.paths.push(river);
    }

    const ctx: RoadContext = { size, region, params, rng, river, inCoast };

    const main = mainRoads(ctx);

    const secondary = secondaryRoads(ctx, main);

    const roads = [...main, ...secondary];

    const paved = params.kind === 'town' || params.kind === 'city' || params.kind === 'capital';

    for (const r of main) scene.paths.push({ ...r, material: paved ? 'cobble' : 'road-dirt' });

    for (const r of secondary) scene.paths.push({ ...r, material: 'road-dirt' });

    const roadIndex = new SpatialIndex<TerrainPath>();

    for (const r of roads) indexPath(roadIndex, r);

    if (river) indexPath(roadIndex, river);

    const buildingIndex = new SpatialIndex<Building>();

    const buildings: Building[] = [];

    const waterIdx = [...(river ? [IDX.river] : []), ...(coast ? [IDX.harbor] : [])];

    let counter = 0;

    const nextId = () => `b${counter++}`;

    const tryPlace = (b: Building): boolean => {
        const poly = buildingPolygon(b);

        const xs = poly.map((p) => p[0]);

        const ys = poly.map((p) => p[1]);

        const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];

        if (x0 < MARGIN || y0 < MARGIN || x1 > size.w - MARGIN || y1 > size.h - MARGIN) return false;

        if (
            collides(b, buildingIndex.near(x0, y0, x1, y1), {
                masks,
                waterIdx,
                roads: roadIndex.near(x0, y0, x1, y1),
                size,
            })
        ) {
            return false;
        }

        buildings.push(b);
        indexBuilding(buildingIndex, b);

        return true;
    };

    const plazaR = { hamlet: 22, village: 30, town: 40, city: 52, capital: 62 }[params.kind];

    paintDab(masks, IDX.plaza, { x: cx * k, y: cy * k, radius: plazaR * k, softness: 0.25, strength: 1 }, 'paint');

    if (!inCoast(cx, cy)) tryPlace(centerBuilding(params.kind, cx, cy, rng, nextId()));

    const cap = KIND_PROFILE[params.kind].maxBuildings;

    const regionForPlots = params.wall ? { ...region, rx: region.rx * 0.9, ry: region.ry * 0.9 } : region;

    const plots = makePlots(roads, regionForPlots, params, rng, cap).sort((a, b) => a.d + rng() * 0.15 - (b.d + rng() * 0.15));

    const leftover: typeof plots = [];

    for (const plot of plots) {
        if (buildings.length >= cap) break;

        if (Math.hypot(plot.x - cx, plot.y - cy) < plazaR * 1.15) continue;

        const b = buildingForPlot(plot, params.kind, rng, nextId());

        if (!tryPlace(b)) {
            const shrunk = { ...b, w: b.w * 0.75, h: b.h * 0.75 };

            if (!tryPlace(shrunk)) leftover.push(plot);
        }
    }

    for (const plot of leftover) {
        if (rng() < params.gardens && !inCoast(plot.x, plot.y)) {
            paintDab(masks, IDX.garden, { x: plot.x * k, y: plot.y * k, radius: (plot.h / 2) * k, softness: 0.4, strength: 1 }, 'paint');
        }
    }

    const fields = Math.round(params.gardens * 14);

    for (let i = 0; i < fields; i++) {
        const a = rng() * Math.PI * 2;

        const f = rrange(rng, 1.1, 1.5);

        const x = cx + Math.cos(a) * region.rx * f;

        const y = cy + Math.sin(a) * region.ry * f;

        if (x < 0 || y < 0 || x > size.w || y > size.h || inCoast(x, y)) continue;

        paintDab(masks, IDX.field, { x: x * k, y: y * k, radius: rrange(rng, 30, 70) * k, softness: 0.3, strength: 1 }, 'paint');
    }

    if (coast) {
        for (const dock of dockCandidates(coast, rng, nextId)) {
            for (const lift of [0, 3, 7]) {
                const shifted = { ...dock, x: dock.x + (coast.side === 'w' ? lift : coast.side === 'e' ? -lift : 0), y: dock.y + (coast.side === 'n' ? lift : coast.side === 's' ? -lift : 0) };

                if (tryPlace(shifted)) break;
            }
        }
    }

    if (params.wall) addWall(scene, region, main, size, tryPlace, nextId, inCoast, rng);

    for (const b of buildings) scene.buildings.push(b);

    return { scene, masks };
}

function addWall(
    scene: TerrainScene,
    region: Region,
    main: TerrainPath[],
    size: { w: number; h: number },
    tryPlace: (b: Building) => boolean,
    nextId: () => string,
    inCoast: (x: number, y: number) => boolean,
    rng: () => number
) {
    const steps = Math.max(48, Math.round((Math.PI * (region.rx + region.ry)) / 8));

    const ring: ([number, number] | null)[] = [];

    for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * Math.PI * 2;

        const x = region.cx + Math.cos(a) * region.rx;

        const y = region.cy + Math.sin(a) * region.ry;

        const gate = main.some((r) => distToPolyline(r.pts, x, y) < r.w / 2 + 9);

        const off = x < MARGIN || y < MARGIN || x > size.w - MARGIN || y > size.h - MARGIN || inCoast(x, y);

        ring.push(gate || off ? null : [x, y]);
    }

    let arc: [number, number][] = [];

    const flush = () => {
        if (arc.length >= 3) {
            scene.paths.push({ kind: 'wall', pts: arc, w: WALL_W, material: 'stone' });

            const towerAt = (p: [number, number]) =>
                tryPlace({ id: nextId(), x: p[0], y: p[1], w: 14, h: 14, r: 0, shape: 'round', roof: 'roof-slate', floors: 2, kind: 'wall-tower' });

            towerAt(arc[0]);
            towerAt(arc[arc.length - 1]);

            for (let i = 9 + Math.floor(rng() * 4); i < arc.length - 4; i += 10) towerAt(arc[i]);
        }

        arc = [];
    };

    for (const p of ring) {
        if (p) arc.push(p);
        else flush();
    }

    flush();
}
