import { protoType } from '@/lib/constants/terrain/settlement';
import { type BuildingFactory, createBuildingFactory, type Dice } from '@/lib/utils/terrain/generate/settlement/building';
import { KIND_PARAMS } from '@/lib/utils/terrain/generate/settlement/kinds';
import { createOccupancy, type Occupancy } from '@/lib/utils/terrain/generate/settlement/occupancy';
import { createReach } from '@/lib/utils/terrain/generate/settlement/river-reach';
import { hashSeed, makeNoise, mulberry32, type ProtoNoise } from '@/lib/utils/terrain/settlement/rng';
import { type CoastFns, emptySettlement } from '@/lib/utils/terrain/settlement/scene';
import type { Settlement, SettlementKind } from '@/types/maps/terrain';

export interface GenOpts {
    seedKey: string;
    kind: SettlementKind;
    w: number;
    h: number;
    wall: boolean;
    river: boolean;
    coast: boolean;
    clear?: boolean;
}

export interface GenCtx extends Dice, Occupancy, BuildingFactory {
    W: number;
    H: number;
    LL: number;
    isV: boolean;
    isC: boolean;
    Rw: number;
    o: GenOpts;
    N: ProtoNoise;
    M: Settlement;
    cx: number;
    cy: number;
    cf: CoastFns | null;
    id(): number;
    inWater(x: number, y: number, m?: number): boolean;
    /** Whether the bank is less than `m` away. */
    nearRiver(x: number, y: number, m: number): boolean;
    inCoast(x: number, y: number): boolean;
}

export function createGenCtx(o: GenOpts): GenCtx {
    const { w: W, h: H } = o;

    const type = protoType(o.kind);

    const R = mulberry32(hashSeed(`${o.seedKey}|${type}`));

    const N = makeNoise(R);

    const rr = (a: number, b: number) => a + (b - a) * R();

    const dice: Dice = {
        R,
        rr,
        pick: (a) => a[Math.floor(R() * a.length)],
        ri: (a, b) => Math.floor(rr(a, b + 1)),
    };

    const M = emptySettlement({ w: W, h: H }, o.seedKey, o.kind);

    M.opts = { wall: o.wall, river: o.river, coast: o.coast };
    M.biome = R() < 0.7 ? 'savanna-grass-1' : 'jungle-floor-2';

    let nextId = 1;

    const id = () => nextId++;

    let reach: ReturnType<typeof createReach> | null = null;

    const g: GenCtx = {
        W,
        H,
        LL: Math.hypot(W, H),
        isV: type === 'village',
        isC: type === 'city',
        Rw: KIND_PARAMS[o.kind].rw,
        o,
        N,
        M,
        cx: W / 2 + rr(-40, 40),
        cy: H / 2 + rr(-30, 30),
        cf: null,
        id,
        ...dice,
        ...createOccupancy(W, H),
        ...createBuildingFactory(dice, id),
        inCoast: (x, y) => {
            if (!g.cf) return false;

            const [u, v] = g.cf.toLocal(x, y);

            return v < g.cf.coastV(u);
        },
        inWater: (x, y, m = 0) => g.inCoast(x, y) || g.nearRiver(x, y, m),
        nearRiver: (x, y, m) => {
            const { river } = g.M;

            if (!river) return false;

            reach ??= createReach(river.pts);

            return reach(x, y, river.w / 2 + m);
        },
    };

    return g;
}
