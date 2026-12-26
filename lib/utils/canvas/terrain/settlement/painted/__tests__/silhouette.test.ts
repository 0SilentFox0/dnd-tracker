import { describe, expect, it } from 'vitest';

import { drawTowerOblique } from '../fortif';
import { drawTreeStanding } from '../props';
import { paintCtx } from './support';

import type { Rec } from '@/lib/utils/canvas/terrain/settlement/__tests__/mock-ctx';
import { silhouette, type Standing } from '@/lib/utils/terrain/settlement/oblique';
import type { STower, STree } from '@/types/maps/terrain';

interface Box {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
}

function paintedBox(rec: Rec): Box {
    const b: Box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };

    const add = (x: number, y: number, rx = 0, ry = rx) => {
        b.x0 = Math.min(b.x0, x - rx);
        b.x1 = Math.max(b.x1, x + rx);
        b.y0 = Math.min(b.y0, y - ry);
        b.y1 = Math.max(b.y1, y + ry);
    };

    for (const { name, args } of rec.calls) {
        const a = args as number[];

        if (name === 'moveTo' || name === 'lineTo') add(a[0], a[1]);
        else if (name === 'quadraticCurveTo') add(a[2], a[3]);
        else if (name === 'arc') add(a[0], a[1], a[2]);
        else if (name === 'ellipse') add(a[0], a[1], a[2], a[3]);
    }

    return b;
}

function silhouetteBox(it: Standing): Box {
    const poly = silhouette(it);

    return { x0: Math.min(...poly.map((q) => q[0])), x1: Math.max(...poly.map((q) => q[0])), y0: Math.min(...poly.map((q) => q[1])), y1: Math.max(...poly.map((q) => q[1])) };
}

function expectInside(inner: Box, outer: Box): void {
    expect(inner.x0).toBeGreaterThanOrEqual(outer.x0 - 0.5);
    expect(inner.x1).toBeLessThanOrEqual(outer.x1 + 0.5);
    expect(inner.y0).toBeGreaterThanOrEqual(outer.y0 - 0.5);
}

const SPECIES: STree['sp'][] = ['oak', 'birch', 'poplar', 'pine', 'willow', 'bush', 'fruit'];

describe('pick silhouette covers the painted object', () => {
    for (const sp of SPECIES) {
        it(`tree ${sp}`, () => {
            const { p, rec } = paintCtx();

            const o: STree = { id: 1, x: 200, y: 200, r: 10, sp, j: 0.4 };

            drawTreeStanding(p, o);
            expectInside(paintedBox(rec), silhouetteBox({ t: 'tree', id: 1, baseY: 0, o }));
        });
    }

    for (const kind of [{}, { cone: true }, { roof: 'slate' as const }, { roof: 'terra' as const }]) {
        it(`tower ${JSON.stringify(kind)}`, () => {
            const { p, rec } = paintCtx();

            const o: STower = { id: 2, x: 200, y: 200, r: 9, ...kind };

            drawTowerOblique(p, o);
            expectInside(paintedBox(rec), silhouetteBox({ t: 'tower', id: 2, baseY: 0, o }));
        });
    }
});
