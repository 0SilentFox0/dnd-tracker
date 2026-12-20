import { describe, expect, it } from 'vitest';

import { generateWorld } from '@/lib/utils/terrain/generate/world';
import { structuralMetrics } from '@/lib/utils/terrain/generate/world/metrics';

const N = 20;

const THRESHOLD = 0.15;

describe('world generator variety', () => {
    // Measured alone: 15 s for 20 worlds at 512x512 on a loaded machine; the full suite doubles that.
    it('>= 95% of seed pairs differ structurally', () => {
        const metrics = Array.from({ length: N }, (_, seed) => {
            const { scene, masks } = generateWorld({ seed: seed + 1, size: { w: 512, h: 512 }, style: 'color', extra: { settlements: false } });

            return structuralMetrics(scene, masks);
        });

        let pairs = 0;

        let ok = 0;

        for (let i = 0; i < N; i++) {
            for (let j = i + 1; j < N; j++) {
                pairs++;

                if (Math.hypot(...metrics[i].map((v, k) => v - metrics[j][k])) >= THRESHOLD) ok++;
            }
        }

        expect(ok / pairs).toBeGreaterThanOrEqual(0.95);
    }, 60000);
});
