import { describe, expect, it, vi } from 'vitest';

import { loadRoofImages } from '@/lib/utils/canvas/terrain/roof-images';
import { emptyScene } from '@/lib/utils/terrain/scene';

describe('loadRoofImages', () => {
    const scene = {
        ...emptyScene('location', { w: 100, h: 100 }, 'color', 1, 'grass'),
        buildings: [
            { id: 'a', x: 1, y: 1, w: 5, h: 5, r: 0, shape: 'rect' as const, roof: 'roof-slate' },
            { id: 'b', x: 9, y: 9, w: 5, h: 5, r: 0, shape: 'rect' as const, roof: 'roof-slate' },
            { id: 'c', x: 9, y: 9, w: 5, h: 5, r: 0, shape: 'rect' as const, roof: 'unknown-roof' },
        ],
    };

    const image = {} as TexImageSource;

    it('loads each used roof once, skips unknown materials and cached roofs', async () => {
        const cache = new Map<string, TexImageSource>();

        const load = vi.fn(async () => image);

        await loadRoofImages(scene, cache, load);
        await loadRoofImages(scene, cache, load);

        expect(load).toHaveBeenCalledTimes(1);
        expect(load).toHaveBeenCalledWith('/assets/terrain/textures/roof-slate.webp');
        expect([...cache.keys()]).toEqual(['roof-slate']);
    });

    it('leaves a roof uncached when its texture is missing so it can be retried', async () => {
        const cache = new Map<string, TexImageSource>();

        await loadRoofImages(scene, cache, async () => null);

        expect(cache.size).toBe(0);
    });
});
