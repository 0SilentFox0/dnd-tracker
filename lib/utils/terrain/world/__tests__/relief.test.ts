import { describe, expect, it } from 'vitest';

import { RELIEF } from '@/lib/constants/terrain/atlas';
import { atlasDefines } from '@/lib/constants/terrain/atlas-glsl';
import { worldSlot } from '@/lib/constants/terrain/world-channels';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { groundFromScreen, liftScene, reliefAt, reliefLow, ridgePeaks } from '@/lib/utils/terrain/world/relief';

function scene(w: number, h: number, land = true) {
    const set = createMaskSet(w, h, 7);

    const l = worldSlot('land');

    if (land) for (let i = 0; i < w * h; i++) set.data[l.mask][i * 4 + l.channel] = 255;

    return set;
}

const paint = (set: ReturnType<typeof scene>, c: 'mount' | 'hills', fn: (x: number, y: number) => boolean) => {
    const s = worldSlot(c);

    for (let y = 0; y < set.h; y++) for (let x = 0; x < set.w; x++) if (fn(x, y)) set.data[s.mask][(y * set.w + x) * 4 + s.channel] = 255;
};

describe('reliefLow', () => {
    it('is zero over sea', () => {
        const f = reliefLow(scene(128, 96, false));

        expect(f.max).toBe(0);
        expect(f.data.every((v) => v === 0)).toBe(true);
    });

    it('peaks at the centre of a mount blob and falls off monotonically', () => {
        const set = scene(256, 256);

        paint(set, 'mount', (x, y) => Math.hypot(x - 128, y - 128) <= 40);

        const f = reliefLow(set);

        expect(f.max).toBeCloseTo(f.data[128 * 256 + 128], 5);

        let prev = Infinity;

        for (let r = 0; r <= 110; r += 2) {
            const v = f.data[128 * 256 + 128 + r];

            expect(v).toBeLessThanOrEqual(prev + 1e-6);
            prev = v;
        }
    });

    it('puts ridge peaks along a mount stroke axis', () => {
        const set = scene(256, 128);

        paint(set, 'mount', (x, y) => x >= 28 && x < 228 && y >= 54 && y < 74);

        const peaks = ridgePeaks(reliefLow(set), 0.3, 16);

        expect(peaks.length).toBeGreaterThan(3);

        for (const p of peaks) expect(Math.abs(p.v * 128 - 64)).toBeLessThan(3);
    });

    it('stays finite without hills and on degenerate sizes', () => {
        for (const [w, h] of [[1, 64], [192, 128]] as const) {
            const set = scene(w, h);

            paint(set, 'mount', (x) => x % 3 === 0);

            const f = reliefLow(set);

            expect(f.data.every(Number.isFinite)).toBe(true);
            expect(Number.isFinite(reliefAt(f, 0.5, 0.5))).toBe(true);
        }
    });
});

describe('atlasDefines', () => {
    it('emits one define per constant', () => {
        const d = atlasDefines();

        expect(d).toContain(`#define RELIEF_SPINE_POW ${RELIEF.spinePow}`);
        expect(d).toContain('#define ATLAS_LIGHT vec3(-0.55,-0.83,0.9)');
        expect(d).toContain('#define PAL_SEA_DEEP vec3(0.24,0.32,0.34)');
    });
});

describe('groundFromScreen', () => {
    const size = { w: 64, h: 64 };

    const field = (fn: (x: number, y: number) => number) => {
        const data = new Float32Array(64 * 64);

        let max = 0;

        for (let y = 0; y < 64; y++)
            for (let x = 0; x < 64; x++) {
                data[y * 64 + x] = fn(x, y);
                max = Math.max(max, data[y * 64 + x]);
            }

        return { w: 64, h: 64, data, max };
    };

    const cone = field((x, y) => Math.max(0, 1 - Math.hypot(x - 32, y - 32) / 20));

    it('returns the same point on a flat field', () => {
        const flat = field(() => 0);

        expect(groundFromScreen(flat, size, { x: 10, y: 12 })).toEqual({ x: 10, y: 12 });
    });

    it('finds the south-slope ground point that projects under the cursor', () => {
        const p = { x: 32, y: 40 };

        const g = groundFromScreen(cone, size, p);

        expect(g.x).toBe(p.x);
        expect(g.y).toBeGreaterThan(p.y);
        expect(Math.abs(g.y - liftScene(reliefAt(cone, g.x / 64, g.y / 64), size) - p.y)).toBeLessThanOrEqual(0.6);
    });

    it('never returns a point behind (north of) the cursor', () => {
        const peakTop = 32 - liftScene(1, size);

        const g = groundFromScreen(cone, size, { x: 32, y: peakTop - 1 });

        expect(g.y).toBeGreaterThanOrEqual(peakTop - 1);
        expect(g.y).toBeLessThan(32 + 20);
    });
});
