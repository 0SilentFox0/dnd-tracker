import { describe, expect, it } from 'vitest';

import { generateLocation, type LocationKind } from '@/lib/utils/terrain/generate/location';

const N = 20;

describe('generateLocation variety', () => {
    it.each(['village', 'town', 'city'] as LocationKind[])('%s: at least 95% of seed pairs differ', (kind) => {
        const sigs = Array.from({ length: N }, (_, i) => {
            const { scene } = generateLocation({ seed: i + 1, size: { w: 1400, h: 1000 }, style: 'color', kind });

            return JSON.stringify([scene.paths, scene.buildings]);
        });

        let different = 0;

        let pairs = 0;

        for (let i = 0; i < N; i++) {
            for (let j = i + 1; j < N; j++) {
                pairs++;

                if (sigs[i] !== sigs[j]) different++;
            }
        }

        expect(different / pairs).toBeGreaterThanOrEqual(0.95);
    });
});
