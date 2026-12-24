import { describe, expect, it, vi } from 'vitest';

import { createGenCtx } from '@/lib/utils/terrain/generate/settlement/context';
import { setupCoast } from '@/lib/utils/terrain/generate/settlement/water';

describe('setupCoast', () => {
    it.each(['1', '2', '3', '4'])('works the shore out once per row of cells and blocks the sea (seed %s)', (seedKey) => {
        const g = createGenCtx({ seedKey, kind: 'city', w: 1400, h: 1000, wall: false, river: false, coast: true });

        const noise = vi.spyOn(g.N, 'fbm');

        setupCoast(g);

        expect(noise.mock.calls.length).toBeLessThan(3000);

        noise.mockRestore();

        for (let x = 20; x < 1400; x += 60) for (let y = 20; y < 1000; y += 60) if (g.inCoast(x, y)) expect(g.blocked(x, y)).toBe(true);
    });
});
