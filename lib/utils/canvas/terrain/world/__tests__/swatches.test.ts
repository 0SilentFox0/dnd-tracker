// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    create: vi.fn(),
    load: vi.fn(async () => true),
}));

vi.mock('../../renderer', () => ({ createTerrainRenderer: mocks.create }));
vi.mock('../../assets', () => ({
    createTerrainAssetCache: () => ({ textures: new Set(), stamps: new Map(), loader: {} }),
    loadTerrainAssets: mocks.load,
}));

import { renderWorldSwatches, resetWorldSwatchCache, worldSwatchMasks } from '../swatches';

import { worldSlot } from '@/lib/constants/terrain/world-channels';
import { releaseSwatches } from '@/lib/utils/canvas/terrain/preview/swatch-press';

const fakeRenderer = () => ({
    readPixels: vi.fn(() => ({ width: 2, height: 2 })),
    uploadMasks: vi.fn(),
    settleAsync: vi.fn(() => Promise.resolve()),
    dispose: vi.fn(),
});

beforeEach(() => {
    resetWorldSwatchCache();
    releaseSwatches();
    mocks.create.mockReset();
    mocks.load.mockClear();

    HTMLCanvasElement.prototype.getContext = vi.fn(() => ({ putImageData: vi.fn(), getExtension: () => null })) as never;
    HTMLCanvasElement.prototype.toDataURL = vi.fn(() => 'data:image/webp;base64,XX');
});

const at = (set: ReturnType<typeof worldSwatchMasks>, c: Parameters<typeof worldSlot>[0], x: number, y: number) => {
    const s = worldSlot(c);

    return set.data[s.mask][(y * set.w + x) * 4 + s.channel];
};

describe('renderWorldSwatches', () => {
    it('renders each id once with one kept renderer and caches per style and scale', async () => {
        const renderer = fakeRenderer();

        mocks.create.mockReturnValue(renderer);

        const first = await renderWorldSwatches(['desert', 'deep', 'blizzard'], 'color', 3, 2);

        expect(first.size).toBe(3);
        expect(mocks.create).toHaveBeenCalledTimes(1);
        expect(renderer.readPixels).toHaveBeenCalledTimes(3);
        expect(renderer.readPixels).toHaveBeenCalledWith(2, 2, { anim: true, time: 3 });

        await renderWorldSwatches(['desert', 'deep'], 'color', 3, 2);

        expect(mocks.create).toHaveBeenCalledTimes(1);

        await renderWorldSwatches(['desert'], 'color', 1, 2);

        expect(mocks.create).toHaveBeenCalledTimes(1);
        expect(renderer.readPixels).toHaveBeenCalledTimes(4);
        expect(renderer.settleAsync).toHaveBeenCalledTimes(4);
    });

    it('returns an empty map without WebGL2', async () => {
        mocks.create.mockReturnValue(null);

        expect((await renderWorldSwatches(['grass'], 'color', 1)).size).toBe(0);
    });
});

describe('worldSwatchMasks', () => {
    it('builds land+channel for ground, sea-only for water and a coast for shapes', () => {
        const desert = worldSwatchMasks('desert');

        expect(at(desert, 'land', 0, 0)).toBe(255);
        expect(at(desert, 'desert', 0, 0)).toBe(255);
        expect(at(worldSwatchMasks('grass'), 'desert', 5, 5)).toBe(0);

        const lagoon = worldSwatchMasks('lagoon');

        expect(at(lagoon, 'land', 5, 5)).toBe(0);
        expect(at(lagoon, 'lagoon', 5, 5)).toBe(255);

        const land = worldSwatchMasks('shape-land');

        expect(at(land, 'land', 128, 128)).toBe(255);
        expect(at(land, 'land', 0, 0)).toBe(0);
        expect(at(worldSwatchMasks('shape-sea'), 'land', 128, 128)).toBe(0);
        expect(at(worldSwatchMasks('hell'), 'volcanic', 1, 1)).toBe(255);
    });

    it.each(['badlands', 'ash', 'steppe', 'glowmoss', 'crystal', 'necrotic', 'cave'] as const)('builds land + %s for the new grounds', (id) => {
        const set = worldSwatchMasks(id);

        expect(set.data).toHaveLength(8);
        expect(at(set, 'land', 3, 3)).toBe(255);
        expect(at(set, id, 3, 3)).toBe(255);
    });

    it.each(['fog', 'storm', 'sandstorm', 'arcane'] as const)('fills land + %s for the new effects', (id) => {
        const set = worldSwatchMasks(id);

        expect(at(set, 'land', 3, 3)).toBe(255);
        expect(at(set, id, 3, 3)).toBe(255);
    });

    it('keys the cache by look', async () => {
        const r = fakeRenderer();

        mocks.create.mockReturnValue(r);
        await renderWorldSwatches(['forest'], 'color', 1, 2, 'painted');
        await renderWorldSwatches(['forest'], 'color', 1, 2, 'schematic');
        expect(r.readPixels).toHaveBeenCalledTimes(1 + 1);
    });
});

describe('effect swatches', () => {
    it('shows an effect at x1 over a ~300 ref-px window', async () => {
        const { worldSwatchScene, FX_SWATCH } = await import('../swatches');

        const { refScaleOf } = await import('@/lib/constants/terrain/world-channels');

        const scene = worldSwatchScene('storm', 'color', 3);

        expect(scene.worldScale).toBeUndefined();
        expect(refScaleOf(scene) * 96).toBeCloseTo(FX_SWATCH.refWindow, -1);
        expect(worldSwatchScene('desert', 'color', 3).worldScale).toBe(3);
    });

    it('renders the storm tile inside a lightning flash', async () => {
        const { fxSwatchTime } = await import('../swatches');

        const { stormFlash } = await import('@/lib/utils/canvas/terrain/world/glsl/fx2-glsl');

        expect(stormFlash(fxSwatchTime('storm'), { x: 0, y: 0 })).toBeGreaterThan(0);
        expect(fxSwatchTime('fog')).toBe(3);
    });
});
