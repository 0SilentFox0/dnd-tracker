import { describe, expect, it } from 'vitest';

import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { scatterCarpets } from '@/lib/utils/terrain/world/stamps/carpet-scatter';

describe('scatterCarpets blur sharing', () => {
    it('reads and blurs each mask channel once per scatter', () => {
        const set = createMaskSet(64, 48, 3);

        let reads = 0;

        const data = new Proxy(set.data, {
            get(t, k, r) {
                if (typeof k === 'string' && /^\d+$/.test(k)) reads++;

                return Reflect.get(t, k, r);
            },
        });

        scatterCarpets({ ...set, data }, { w: 1536, h: 1024 }, 1, 'color', { worldScale: 1, catalog: { tree: { variants: ['t0'] } } });

        expect(reads).toBeGreaterThan(0);
        expect(reads).toBeLessThanOrEqual(17);
    });
});
