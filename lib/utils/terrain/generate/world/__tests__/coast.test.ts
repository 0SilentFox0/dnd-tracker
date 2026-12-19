import { describe, expect, it } from 'vitest';

import { generateWorldDetail } from '@/lib/utils/terrain/generate/world';
import { randomWorldParams } from '@/lib/utils/terrain/generate/world/params';
import { readChannel } from '@/lib/utils/terrain/world/blur';

const SIZE = { w: 576, h: 384 };

const landOf = (seed: number, relief?: string) => {
    const params = randomWorldParams(seed);

    const w = generateWorldDetail({ seed, size: SIZE, style: 'color', params: relief ? { ...params, relief: relief as typeof params.relief } : undefined });

    return { land: readChannel(w.masks, 'land'), w: w.masks.w, h: w.masks.h };
};

function longestStraightRun(flips: number[]): number {
    let best = 0;

    let start = 0;

    for (let i = 0; i < flips.length; i++) {
        if (flips[i] < 0 || flips[start] < 0 || Math.abs(flips[i] - flips[start]) > 2) start = i;

        best = Math.max(best, i - start + 1);
    }

    return best;
}

// Multi-seed generation runs 2-3 s alone (measured), which exceeds the 5 s default once CPU is shared.
const GENERATION_TIMEOUT = 20_000;

describe('world coasts are organic', () => {
    it('has no straight border-parallel coast in the outer band', () => {
        for (let seed = 1; seed <= 6; seed++) {
            const { land, w, h } = landOf(seed);

            const band = (n: number) => Math.round(n * 0.08);

            const colFlips = (fromTop: boolean) => {
                const out: number[] = [];

                for (let x = 0; x < w; x++) {
                    let f = -1;

                    for (let k = 1; k < band(h); k++) {
                        const y = fromTop ? k : h - 1 - k;

                        const prev = fromTop ? y - 1 : y + 1;

                        if (land[prev * w + x] < 0.5 && land[y * w + x] >= 0.5) {
                            f = y;
                            break;
                        }
                    }

                    out.push(f);
                }

                return out;
            };

            const rowFlips = (fromLeft: boolean) => {
                const out: number[] = [];

                for (let y = 0; y < h; y++) {
                    let f = -1;

                    for (let k = 1; k < band(w); k++) {
                        const x = fromLeft ? k : w - 1 - k;

                        const prev = fromLeft ? x - 1 : x + 1;

                        if (land[y * w + prev] < 0.5 && land[y * w + x] >= 0.5) {
                            f = x;
                            break;
                        }
                    }

                    out.push(f);
                }

                return out;
            };

            expect(longestStraightRun(colFlips(true)), `seed ${seed} top`).toBeLessThan(w * 0.4);
            expect(longestStraightRun(colFlips(false)), `seed ${seed} bottom`).toBeLessThan(w * 0.4);
            expect(longestStraightRun(rowFlips(true)), `seed ${seed} left`).toBeLessThan(h * 0.4);
            expect(longestStraightRun(rowFlips(false)), `seed ${seed} right`).toBeLessThan(h * 0.4);
        }
    }, GENERATION_TIMEOUT);

    it('rift shores are not straight lines', () => {
        let checked = 0;

        for (let seed = 1; seed <= 8; seed++) {
            const { land, w, h } = landOf(seed, 'rift');

            const pts: [number, number][] = [];

            for (let y = 0; y < h; y++) {
                for (let x = 1; x < w; x++) {
                    if (land[y * w + x - 1] >= 0.5 && land[y * w + x] < 0.5 && x > w * 0.25 && x < w * 0.75) pts.push([x, y]);
                }
            }

            if (pts.length < 20) continue;

            const n = pts.length;

            const mx = pts.reduce((s, p) => s + p[0], 0) / n;

            const my = pts.reduce((s, p) => s + p[1], 0) / n;

            let sxx = 0;

            let sxy = 0;

            let syy = 0;

            for (const [x, y] of pts) {
                sxx += (x - mx) ** 2;
                sxy += (x - mx) * (y - my);
                syy += (y - my) ** 2;
            }

            const theta = 0.5 * Math.atan2(2 * sxy, sxx - syy);

            const nxv = -Math.sin(theta);

            const nyv = Math.cos(theta);

            const resid = Math.max(...pts.map(([x, y]) => Math.abs((x - mx) * nxv + (y - my) * nyv)));

            checked++;
            expect(resid, `seed ${seed}`).toBeGreaterThan(Math.max(w, h) * 0.02);
        }

        expect(checked).toBeGreaterThan(3);
    }, GENERATION_TIMEOUT);
});
