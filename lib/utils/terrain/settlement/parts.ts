import type { Pt, SBuilding, SPart } from '@/types/maps/terrain';

export interface Plane {
    p: Pt[];
    n: Pt;
    rot: number;
}

export function partsOf(b: Pick<SBuilding, 'x' | 'y' | 'w' | 'h' | 'a' | 'hip' | 'pyr' | 'rk' | 'wings' | 'parts'>): SPart[] {
    if (b.parts) return b.parts;

    const ps: SPart[] = [{ x: b.x, y: b.y, w: b.w, h: b.h, a: b.a, hip: b.hip, pyr: b.pyr, rk: b.rk }];

    const ca = Math.cos(b.a);

    const sa = Math.sin(b.a);

    for (const wg of b.wings) {
        const lx = wg.c;

        const ly = (wg.sd * wg.wl) / 2;

        const a2 = b.a + (wg.sd * Math.PI) / 2;

        ps.push({
            x: b.x + lx * ca - ly * sa,
            y: b.y + lx * sa + ly * ca,
            w: wg.wl,
            h: wg.ww,
            a: a2,
            hip: wg.hip,
            cut: true,
            rk: b.rk,
        });
    }

    return ps;
}

export function planesOf(p: SPart): { planes: Plane[]; ridge: [Pt, Pt] } {
    const w = p.w / 2;

    const h = p.h / 2;

    if (p.cut) {
        const rl = p.hip ? Math.max(w - h, 0) : w;

        const pl: Plane[] = [
            { p: [[-w, -h], [w, -h], [rl, 0], [-w, 0]], n: [0, -1], rot: 0 },
            { p: [[-w, 0], [rl, 0], [w, h], [-w, h]], n: [0, 1], rot: Math.PI },
        ];

        if (p.hip) pl.push({ p: [[w, -h], [w, h], [rl, 0]], n: [1, 0], rot: -Math.PI / 2 });

        return { planes: pl, ridge: [[-w, 0], [rl, 0]] };
    }

    if (p.hip) {
        const rl = p.pyr ? 0 : Math.max(w - h, w * 0.15);

        return {
            planes: [
                { p: [[-w, -h], [w, -h], [rl, 0], [-rl, 0]], n: [0, -1], rot: 0 },
                { p: [[w, h], [-w, h], [-rl, 0], [rl, 0]], n: [0, 1], rot: Math.PI },
                { p: [[-w, h], [-w, -h], [-rl, 0]], n: [-1, 0], rot: Math.PI / 2 },
                { p: [[w, -h], [w, h], [rl, 0]], n: [1, 0], rot: -Math.PI / 2 },
            ],
            ridge: [[-rl, 0], [rl, 0]],
        };
    }

    return {
        planes: [
            { p: [[-w, -h], [w, -h], [w, 0], [-w, 0]], n: [0, -1], rot: 0 },
            { p: [[-w, 0], [w, 0], [w, h], [-w, h]], n: [0, 1], rot: Math.PI },
        ],
        ridge: [[-w, 0], [w, 0]],
    };
}
