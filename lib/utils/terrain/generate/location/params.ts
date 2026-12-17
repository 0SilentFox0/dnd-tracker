export type LocationKind = 'hamlet' | 'village' | 'town' | 'city' | 'capital';

export type LocationPlan = 'radial' | 'grid' | 'river' | 'crossroads';

export type Side = 'n' | 'e' | 's' | 'w';

export interface LocationParams {
    kind: LocationKind;
    plan: LocationPlan;
    mainRoads: number;
    river: boolean;
    coast: Side | null;
    wall: boolean;
    /** Settlement extent as a fraction of the scene half-size. */
    area: number;
    density: number;
    gardens: number;
    roadWidth: number;
}

export type Rng = () => number;

export function mulberry(seed: number): Rng {
    let a = seed | 0;

    return () => {
        a = (a + 0x6d2b79f5) | 0;

        let t = Math.imul(a ^ (a >>> 15), 1 | a);

        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;

        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export const rrange = (rng: Rng, lo: number, hi: number) => lo + (hi - lo) * rng();

export const rint = (rng: Rng, lo: number, hi: number) => Math.floor(rrange(rng, lo, hi + 1));

export function pick<T>(rng: Rng, items: readonly T[]): T {
    return items[Math.floor(rng() * items.length)];
}

interface KindProfile {
    roads: [number, number];
    area: [number, number];
    density: [number, number];
    wall: number;
    maxBuildings: number;
    roadWidth: number;
    coast: number;
    river: number;
}

export const KIND_PROFILE: Record<LocationKind, KindProfile> = {
    hamlet: { roads: [1, 2], area: [0.3, 0.45], density: [0.35, 0.6], wall: 0, maxBuildings: 20, roadWidth: 6, coast: 0.15, river: 0.3 },
    village: { roads: [2, 3], area: [0.4, 0.6], density: [0.4, 0.7], wall: 0, maxBuildings: 70, roadWidth: 7, coast: 0.25, river: 0.45 },
    town: { roads: [3, 5], area: [0.5, 0.7], density: [0.55, 0.85], wall: 0.5, maxBuildings: 260, roadWidth: 9, coast: 0.3, river: 0.5 },
    city: { roads: [4, 6], area: [0.6, 0.8], density: [0.65, 0.9], wall: 0.8, maxBuildings: 700, roadWidth: 10, coast: 0.35, river: 0.5 },
    capital: { roads: [5, 6], area: [0.7, 0.88], density: [0.75, 0.95], wall: 1, maxBuildings: 1400, roadWidth: 12, coast: 0.4, river: 0.55 },
};

export function randomLocationParams(seed: number, kind: LocationKind): LocationParams {
    const rng = mulberry(seed * 7919 + 13);

    const p = KIND_PROFILE[kind];

    return {
        kind,
        plan: pick(rng, ['radial', 'grid', 'river', 'crossroads'] as const),
        mainRoads: rint(rng, p.roads[0], p.roads[1]),
        river: rng() < p.river,
        coast: rng() < p.coast ? pick(rng, ['n', 'e', 's', 'w'] as const) : null,
        wall: rng() < p.wall,
        area: rrange(rng, p.area[0], p.area[1]),
        density: rrange(rng, p.density[0], p.density[1]),
        gardens: rrange(rng, 0.05, 0.35),
        roadWidth: p.roadWidth,
    };
}
