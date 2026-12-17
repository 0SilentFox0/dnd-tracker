import { describe, expect, it } from 'vitest';

import { hexVertices } from '@/lib/utils/battle/grid/hex';
import { mapSize } from '@/lib/utils/battle/grid/layout';
import { battleCoverage } from '@/lib/utils/terrain/battle-coverage';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { deriveTerrainMechanics } from '@/lib/utils/terrain/mechanics';
import { emptyScene } from '@/lib/utils/terrain/scene';

const MAP = { cols: 3, rows: 2, gridType: 'hex' as const };

const { width, height } = mapSize(MAP, 'hex');

const SCALE = 5;

const W = Math.ceil(width / SCALE);

const H = Math.ceil(height / SCALE);

function paintHex(cell: { x: number; y: number }) {
    const set = createMaskSet(W, H, 1);

    const poly = hexVertices(cell).map((v) => ({ x: v.x / SCALE, y: v.y / SCALE }));

    for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
            const inside = poly.every((a, i) => {
                const b = poly[(i + 1) % poly.length];

                return (b.x - a.x) * (y + 0.5 - a.y) - (b.y - a.y) * (x + 0.5 - a.x) >= 0;
            });

            if (inside) set.data[0][(y * W + x) * 4] = 255;
        }

    return set;
}

describe('battle coverage on a hex grid', () => {
    it('counts pixels inside the hex polygon, not a square cell', () => {
        const cov = battleCoverage(paintHex({ x: 1, y: 0 }), 1, MAP);

        expect(cov[1]).toBeGreaterThan(0.95);

        for (const i of [0, 2, 3, 4, 5]) expect(cov[i]).toBeLessThan(0.1);
    });

    it('derives blocked only for the painted hex', () => {
        const scene = emptyScene('battle', { w: W, h: H }, 'color', 1, 'grass');

        scene.materials = ['deep-water'];

        scene.battle = { ...scene.battle!, cols: MAP.cols, rows: MAP.rows };

        const r = deriveTerrainMechanics({
            scene,
            coverage: battleCoverage(paintHex({ x: 1, y: 0 }), 1, MAP),
            grid: 'hex',
        });

        expect(r.blocked).toEqual(['1:0']);
    });
});
