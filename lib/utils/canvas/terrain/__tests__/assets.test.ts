import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/utils/common/browser/image-decode', () => ({ loadImage: vi.fn(async (name: string) => ({ name })) }));

import { createTerrainAssetCache, loadTerrainAssets, settlementSpriteFiles } from '../assets';
import type { TerrainRenderer } from '../renderer';

import { SETTLEMENT_TEXTURE_FILES } from '@/lib/constants/terrain/settlement';
import { stampVariants } from '@/lib/constants/terrain/stamps';
import { WORLD_CHANNELS, WORLD_TEXTURE_FILES } from '@/lib/constants/terrain/world-channels';
import { emptyScene } from '@/lib/utils/terrain/scene';
import { emptyWorldScene } from '@/lib/utils/terrain/world/scene';
import { PAINTED_CATEGORIES } from '@/lib/utils/terrain/world/stamps/auto-stamps';
import { CARPET_CATEGORIES } from '@/lib/utils/terrain/world/stamps/carpet-sets';
import { WM_NATURE_CATEGORIES } from '@/lib/utils/terrain/world/stamps/painted-pick';

const scene = emptyScene('location', { w: 1024, h: 768 }, 'color', 1, 'grass');

function setup() {
    const renderer = {
        warm: () => Promise.resolve(),
        setScene: vi.fn(),
        setStamps: vi.fn(),
    } as unknown as TerrainRenderer;

    const cache = createTerrainAssetCache();

    const get = vi.fn(async () => ({}) as TexImageSource);

    cache.loader = { get };

    return { renderer, cache, get };
}

describe('loadTerrainAssets', () => {
    it('loads the three ground/sea textures and 7 roofs for a location, never a material', async () => {
        const { renderer, cache, get } = setup();

        await loadTerrainAssets(renderer, scene, cache, () => false);

        const names = [...vi.mocked(renderer.setScene).mock.calls[0][1].keys()];

        expect(names).toHaveLength(10);
        expect(names.filter((n) => n.startsWith('roof-'))).toHaveLength(7);
        expect(names).toEqual(expect.arrayContaining(['savanna-grass-1', 'jungle-floor-2', 'sea-floor-1']));
        expect(get).not.toHaveBeenCalledWith(expect.stringContaining('street-cobble'));
    });

    it('uploads textures once per scene and reuses the cache', async () => {
        const { renderer, cache, get } = setup();

        expect(await loadTerrainAssets(renderer, scene, cache, () => false)).toBe(true);

        const first = vi.mocked(renderer.setScene).mock.calls[0][1];

        expect(first.size).toBe(Object.keys(SETTLEMENT_TEXTURE_FILES).length);
        expect(get).toHaveBeenCalledTimes(first.size);

        await loadTerrainAssets(renderer, scene, cache, () => false);

        expect(vi.mocked(renderer.setScene).mock.calls[1][1].size).toBe(0);
        expect(get).toHaveBeenCalledTimes(first.size);
        expect(renderer.setStamps).toHaveBeenCalledTimes(2);
    });

    it('stops before stamps when cancelled after textures', async () => {
        const { renderer, cache } = setup();

        let calls = 0;

        const ok = await loadTerrainAssets(renderer, scene, cache, () => ++calls > 1);

        expect(ok).toBe(false);
        expect(renderer.setScene).toHaveBeenCalledTimes(1);
        expect(renderer.setStamps).not.toHaveBeenCalled();
    });

    it('does not touch the renderer when cancelled before textures resolve', async () => {
        const { renderer, cache } = setup();

        expect(await loadTerrainAssets(renderer, scene, cache, () => true)).toBe(false);
        expect(renderer.setScene).not.toHaveBeenCalled();
    });

    it('loads every world texture and never resolves channel ids as materials', async () => {
        const { renderer, cache, get } = setup();

        const world = emptyWorldScene({ w: 1024, h: 768 }, 'color', 1);

        expect(world.materials).toEqual([...WORLD_CHANNELS]);
        expect(await loadTerrainAssets(renderer, world, cache, () => false)).toBe(true);
        expect(get).toHaveBeenCalledTimes(WORLD_TEXTURE_FILES.length);
        expect([...vi.mocked(renderer.setScene).mock.calls[0][1].keys()].sort()).toEqual(
            [...WORLD_TEXTURE_FILES].sort()
        );
    });

    it('loads the painted auto stamp images only for the painted look', async () => {
        const painted = setup();

        const world = emptyWorldScene({ w: 1024, h: 768 }, 'color', 1);

        await loadTerrainAssets(painted.renderer, world, painted.cache, () => false);

        const expected = [...new Set([...PAINTED_CATEGORIES, ...WM_NATURE_CATEGORIES, ...CARPET_CATEGORIES].flatMap((c) => stampVariants('color', c)))];

        expect(painted.get.mock.calls.length).toBe(WORLD_TEXTURE_FILES.length);
        expect(expected.length).toBeGreaterThan(50);
        expect([...painted.cache.stamps.keys()].sort()).toEqual([...expected].sort());

        const schematic = setup();

        await loadTerrainAssets(schematic.renderer, { ...world, stampLook: 'schematic' }, schematic.cache, () => false);

        expect(schematic.cache.stamps.size).toBe(0);
    });
});

describe('settlementSpriteFiles', () => {
    it('asks for st-* sprites only in the painted colour look of a location', () => {
        const painted = { ...scene, stampLook: 'painted' as const };

        expect(settlementSpriteFiles({ ...scene, stampLook: 'schematic' })).toEqual([]);
        expect(settlementSpriteFiles({ ...painted, style: 'ink' })).toEqual([]);
        expect(settlementSpriteFiles(painted).every((f) => f.length > 0)).toBe(true);
    });
});
