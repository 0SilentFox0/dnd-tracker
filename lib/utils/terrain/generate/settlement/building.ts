import { rectCorners } from '@/lib/utils/terrain/settlement/geometry';
import { partsOf } from '@/lib/utils/terrain/settlement/parts';
import type { Pt, RoofKind, SBuilding } from '@/types/maps/terrain';

export interface Dice {
    /** The next number of the seeded stream, 0..1. */
    R(): number;
    rr(a: number, b: number): number;
    pick<T>(a: readonly T[]): T;
    ri(a: number, b: number): number;
}

export interface BuildingFactory {
    mkB(x: number, y: number, w: number, h: number, a: number, kind: SBuilding['kind'], rk: RoofKind, extra?: Partial<SBuilding>): SBuilding;
    addWings(b: SBuilding, sd: 1 | -1, chance: number, fit: ((q: Pt[]) => boolean) | null): void;
}

/** Every property draws from the stream in a fixed order: reordering them changes saved seeds. */
export function createBuildingFactory({ R, rr, ri }: Dice, id: () => number): BuildingFactory {
    return {
        mkB: (x, y, w, h, a, kind, rk, extra) => ({
            id: id(),
            x,
            y,
            w,
            h,
            a,
            kind,
            rk,
            tone: rr(0.86, 1.1),
            tint: `hsl(${ri(0, 360)},${ri(15, 40)}%,${ri(62, 92)}%)`,
            ox: rr(0, 400),
            oy: rr(0, 400),
            ps: rr(0.115, 0.15),
            hip: R() < 0.28,
            ht: 1,
            chim: R() < 0.5,
            chimS: [R() < 0.5 ? 1 : -1, R() < 0.5 ? 1 : -1],
            dorm: 0,
            wear: R() < 0.45,
            wings: [],
            ...extra,
        }),
        addWings: (b, sd, chance, fit) => {
            if (R() > chance || b.h < 12 || b.w < 18) return;

            const wl = b.h / 2 + rr(5, 10);

            const ww = Math.min(b.h * rr(0.7, 0.95), b.w * 0.5);

            const c = rr(-0.28, 0.28) * b.w;

            const wing = { c, ww, wl, sd, hip: b.hip };

            const wp = partsOf({ ...b, wings: [wing] })[1];

            if (fit && !fit(rectCorners(wp))) return;

            b.wings.push(wing);

            if (R() < 0.5 && b.w > 26) {
                const w2 = {
                    c: c > 0 ? -b.w * 0.28 : b.w * 0.28,
                    ww: Math.min(b.h * 0.6, 10),
                    wl: b.h / 2 + rr(3, 6),
                    sd: -sd as 1 | -1,
                    hip: b.hip,
                };

                if (!fit || fit(rectCorners(partsOf({ ...b, wings: [w2] })[1]))) b.wings.push(w2);
            }
        },
    };
}
