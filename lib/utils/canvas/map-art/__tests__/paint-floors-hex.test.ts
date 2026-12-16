import { describe, expect, it, vi } from 'vitest';

import type { ArtAssets, ArtCtx } from '../assets';
import { paintScene } from '../paint-scene';

import { FLOOR_MATERIALS } from '@/lib/constants/map-art/materials';
import { hexVertices } from '@/lib/utils/battle/grid/hex';
import { UNIT } from '@/lib/utils/battle/grid/layout';
import { encodeFloors } from '@/lib/utils/battle/map-art/floors';
import { emptyScene } from '@/lib/utils/battle/map-art/scene';

type Pt = { x: number; y: number };

const CELL_PX = 64;

const K = CELL_PX / UNIT;

const assets: ArtAssets = { get: () => ({}) as CanvasImageSource };

function inside(poly: Pt[], p: Pt): boolean {
    let c = false;

    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const a = poly[i];

        const b = poly[j];

        if (
            a.y > p.y !== b.y > p.y &&
            p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x
        )
            c = !c;
    }

    return c;
}

function recorder() {
    let path: Pt[] = [];

    const stack: (Pt[] | null)[] = [];

    let clip: Pt[] | null = null;

    let alpha = 1;

    const bands: { poly: Pt[]; clip: Pt[] | null }[] = [];

    const noop = vi.fn();

    const ctx = {
        save: () => stack.push(clip),
        restore: () => {
            clip = stack.pop() ?? null;
            alpha = 1;
        },
        beginPath: () => {
            path = [];
        },
        moveTo: (x: number, y: number) => path.push({ x, y }),
        lineTo: (x: number, y: number) => path.push({ x, y }),
        closePath: noop,
        clip: () => {
            clip = path;
        },
        fill: () => {
            if (alpha < 0.5) bands.push({ poly: path, clip });
        },
        set globalAlpha(v: number) {
            alpha = v;
        },
        get globalAlpha() {
            return alpha;
        },
        arc: noop,
        stroke: noop,
        fillRect: noop,
        drawImage: noop,
        translate: noop,
        rotate: noop,
        setTransform: noop,
        createPattern: () => ({ setTransform: noop }),
        createLinearGradient: () => ({ addColorStop: noop }),
        createRadialGradient: () => ({ addColorStop: noop }),
    };

    return { ctx, bands };
}

describe('soft-edge bands on hex', () => {
    it('never paint inside an empty cell', () => {
        const [a, b] = FLOOR_MATERIALS.filter((m) => !m.animation);

        const cells = new Uint16Array(256);

        const filled = [
            { x: 1, y: 1, code: a.code },
            { x: 2, y: 1, code: b.code },
        ];

        for (const c of filled) cells[c.y * 16 + c.x] = c.code;

        const { ctx, bands } = recorder();

        paintScene(ctx as unknown as ArtCtx, {
            scene: { ...emptyScene(), floors: encodeFloors({ '0:0': cells }) },
            map: { cols: 5, rows: 5, gridType: 'hex' },
            cellPx: CELL_PX,
            seed: 's',
            assets,
        });

        expect(bands.length).toBeGreaterThan(0);

        const polys = filled.map((c) => hexVertices(c).map((v) => ({ x: v.x * K, y: v.y * K })));

        const leaks: Pt[] = [];

        for (const { poly, clip } of bands) {
            const xs = poly.map((p) => p.x);

            const ys = poly.map((p) => p.y);

            for (let x = Math.min(...xs); x <= Math.max(...xs); x += 2)
                for (let y = Math.min(...ys); y <= Math.max(...ys); y += 2) {
                    const p = { x, y };

                    if (!inside(poly, p)) continue;

                    if (clip && !inside(clip, p)) continue;

                    if (!polys.some((h) => inside(h, p))) leaks.push(p);
                }
        }

        expect(leaks).toEqual([]);
    });
});
