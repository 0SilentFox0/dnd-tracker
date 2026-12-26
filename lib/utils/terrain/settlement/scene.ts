import { DEFAULT_SETTLEMENT_LOOK, protoType, SETTLEMENT_SIZES, type SettlementSizeId } from '@/lib/constants/terrain/settlement';
import { emptyScene } from '@/lib/utils/terrain/scene';
import { hashSeed, makeNoise, mulberry32, type ProtoNoise } from '@/lib/utils/terrain/settlement/rng';
import type { Pt, Settlement, SettlementCoast, SettlementKind, TerrainScene } from '@/types/maps/terrain';

export function settlementSize(
    choice: SettlementSizeId,
    sceneSize: { w: number; h: number }
): { w: number; h: number } {
    const long = SETTLEMENT_SIZES[choice];

    const k = long / Math.max(sceneSize.w, sceneSize.h);

    return { w: Math.round(sceneSize.w * k), h: Math.round(sceneSize.h * k) };
}

export function settlementScale(scene: TerrainScene): number {
    return scene.settlement ? scene.size.w / scene.settlement.w : 1;
}

export function emptySettlement(
    size: { w: number; h: number },
    seedKey: string,
    kind: SettlementKind = 'village'
): Settlement {
    return {
        w: size.w,
        h: size.h,
        seedKey,
        kind,
        opts: { wall: false, river: false, coast: false },
        biome: 'savanna-grass-1',
        name: '',
        subtitle: '',
        nextId: 1,
        roads: [],
        paths: [],
        houses: [],
        yards: [],
        lots: [],
        fields: [],
        trees: [],
        ponds: [],
        bridges: [],
        towers: [],
        gates: [],
        decor: [],
        docks: [],
        boats: [],
        plazas: [],
        greens: [],
        stalls: [],
        river: null,
        coast: null,
        wallPoly: null,
        cityPoly: null,
        gateIdx: [],
        castle: null,
        hallId: null,
        center: [size.w / 2, size.h / 2],
        rw: 0,
        uyards: [],
        uplazas: [],
        ubaileys: [],
        uwalls: [],
        ugates: [],
        utowers: [],
    };
}

export function emptyLocationScene(size: { w: number; h: number }, seed: number): TerrainScene {
    const scene = emptyScene('location', size, 'color', seed, 'grass');

    scene.settlement = emptySettlement(settlementSize('medium', size), String(seed));
    scene.stampLook = DEFAULT_SETTLEMENT_LOOK;

    return scene;
}

export function normalizeLocationScene(scene: TerrainScene): TerrainScene {
    if (scene.settlement) return scene;

    return { ...emptyLocationScene(scene.size, scene.seed), style: scene.style };
}

// Keys that stay precise: rounding angles or texture factors to 0.1 would visibly skew them.
const FINE_KEYS = new Set(['a', 'ps', 'j', 'tone', 'ht']);

export function roundValue(v: unknown, key: string): unknown {
    if (typeof v === 'number') {
        if (!Number.isFinite(v)) return v;

        return FINE_KEYS.has(key) ? Math.round(v * 1000) / 1000 : Math.round(v * 10) / 10;
    }

    if (Array.isArray(v)) return v.map((x) => roundValue(x, key));

    if (v && typeof v === 'object') {
        return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, roundValue(x, k)]));
    }

    return v;
}

export function roundSettlement(s: Settlement): Settlement {
    return roundValue(s, '') as Settlement;
}

export interface CoastFns {
    toLocal(x: number, y: number): Pt;
    toWorld(u: number, v: number): Pt;
    coastV(u: number): number;
}

export function buildCoastFns(N: ProtoNoise, w: number, h: number, c: SettlementCoast): CoastFns {
    const { side, base, amp, off } = c;

    return {
        coastV: (u) => base + amp * (N.fbm(u / 240 + off, 1.7, 4) - 0.5) * 2 + 30 * (N.fbm(u / 70 + off, 9.1, 2) - 0.5),
        toLocal: (x, y) => (side === 0 ? [x, y] : side === 1 ? [y, w - x] : side === 2 ? [x, h - y] : [y, x]),
        toWorld: (u, v) => (side === 0 ? [u, v] : side === 1 ? [w - v, u] : side === 2 ? [u, h - v] : [v, u]),
    };
}

export function coastFns(s: Pick<Settlement, 'coast' | 'seedKey' | 'kind' | 'w' | 'h'>): CoastFns | null {
    if (!s.coast) return null;

    const N = makeNoise(mulberry32(hashSeed(`${s.seedKey}|${protoType(s.kind)}`)));

    return buildCoastFns(N, s.w, s.h, s.coast);
}
