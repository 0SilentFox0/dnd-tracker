import { hash2, type PaintCtx, TAU } from '@/lib/utils/canvas/terrain/settlement/style';
import type { STree } from '@/types/maps/terrain';

type Circle = [x: number, y: number, r: number];

/** What every species is painted with; a tree is the same each time it is drawn. */
export interface TreeBrush {
    c: CanvasRenderingContext2D;
    ink: string;
    t: STree;
    r: number;
    /** Shade of this tree, 0..1. */
    j: number;
    jit(k: number): number;
    /** Path of a circle. */
    circle(x: number, y: number, rad: number): void;
    /** `n` crowns around the trunk and one over it; `spread` and `rad` are in tree radii. */
    crowns(n: number, spread: number, rad: number): Circle[];
}

export type TreePainter = (b: TreeBrush) => void;

export function treeBrush({ c, S }: PaintCtx, t: STree): TreeBrush {
    const { r } = t;

    const jit = (k: number) => hash2(t.x, t.y, k);

    return {
        c,
        ink: S.ink,
        t,
        r,
        j: t.j ?? hash2(t.x, t.y),
        jit,
        circle(x, y, rad) {
            c.beginPath();
            c.arc(x, y, rad, 0, TAU);
        },
        crowns(n, spread, rad) {
            const out: Circle[] = [];

            for (let i = 0; i < n; i++) {
                const a = (i / n) * TAU + jit(1) * 6;

                const d = r * spread * (0.7 + 0.5 * jit(i + 3));

                out.push([t.x + Math.cos(a) * d, t.y + Math.sin(a) * d, r * rad * (0.8 + 0.4 * jit(i + 9))]);
            }

            out.push([t.x, t.y, r * rad * 1.1]);

            return out;
        },
    };
}
