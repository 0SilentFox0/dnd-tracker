import { describe, expect, it } from 'vitest';

import { generateLocation, type LocationKind } from '@/lib/utils/terrain/generate/location';

const N = 20;

describe('generateLocation variety', () => {
    it.each(['village', 'town', 'city'] as LocationKind[])('%s: at least 95% of seed pairs differ', (kind) => {
        const sigs = Array.from({ length: N }, (_, i) => {
            const { scene } = generateLocation({ seed: i + 1, size: { w: 1400, h: 1000 }, style: 'color', kind });

            const length = scene.paths.reduce(
                (n, p) => n + p.pts.slice(1).reduce((m, q, k) => m + Math.hypot(q[0] - p.pts[k][0], q[1] - p.pts[k][1]), 0),
                0
            );

            return {
                buildings: scene.buildings?.length ?? 0,
                paths: scene.paths.length,
                length,
                wall: scene.paths.some((p) => p.kind === 'wall'),
            };
        });

        const rel = (a: number, b: number) => Math.abs(a - b) / Math.max(a, b, 1);

        const differs = (a: (typeof sigs)[number], b: (typeof sigs)[number]) =>
            rel(a.buildings, b.buildings) >= 0.05 ||
            rel(a.length, b.length) >= 0.05 ||
            a.paths !== b.paths ||
            a.wall !== b.wall;

        let different = 0;

        let pairs = 0;

        for (let i = 0; i < N; i++) {
            for (let j = i + 1; j < N; j++) {
                pairs++;

                if (differs(sigs[i], sigs[j])) different++;
            }
        }

        expect(different / pairs).toBeGreaterThanOrEqual(0.95);
    });
});
