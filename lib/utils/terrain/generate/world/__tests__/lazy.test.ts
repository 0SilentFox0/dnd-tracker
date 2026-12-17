import { describe, expect, it } from 'vitest';

import { generateWorldLazy } from '@/lib/utils/terrain/generate/world/lazy';

describe('generateWorldLazy', () => {
    it('resolves to the same world as the sync generator', async () => {
        const { generateWorld } = await import('@/lib/utils/terrain/generate/world');

        const req = { seed: 4, size: { w: 128, h: 96 }, style: 'color' as const };

        expect((await generateWorldLazy(req)).scene).toEqual(generateWorld(req).scene);
    });
});
