// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    create: vi.fn(),
    load: vi.fn(async () => true),
    get: vi.fn(async () => ({}) as unknown),
}));

vi.mock('@/lib/utils/canvas/terrain/renderer', () => ({ createTerrainRenderer: mocks.create }));
vi.mock('@/lib/utils/canvas/terrain/assets', () => ({
    createTerrainAssetCache: () => ({ textures: new Set(), stamps: new Map(), loader: { get: mocks.get } }),
    loadTerrainAssets: mocks.load,
}));

import { releaseSwatches } from '../swatch-press';
import { materialSwatchScene, renderMaterialSwatches, resetSwatchCache } from '../swatches';

const fakeRenderer = () => ({
    readPixels: vi.fn(() => ({ width: 2, height: 2 })),
    dispose: vi.fn(),
});

beforeEach(() => {
    resetSwatchCache();
    releaseSwatches();
    mocks.create.mockReset();
    mocks.load.mockClear();

    mocks.get.mockClear();

    HTMLCanvasElement.prototype.getContext = vi.fn(() => ({ putImageData: vi.fn(), fillRect: vi.fn(), drawImage: vi.fn(), getExtension: () => null })) as never;
    HTMLCanvasElement.prototype.toDataURL = vi.fn(() => 'data:image/webp;base64,XX');
});

describe('renderMaterialSwatches', () => {
    it('renders one swatch per id with a kept renderer and caches them', async () => {
        const renderer = fakeRenderer();

        mocks.create.mockReturnValue(renderer);

        const first = await renderMaterialSwatches(['grass', 'sand'], 'color', 2);

        expect(first.get('grass')).toBe('data:image/webp;base64,XX');
        expect(first.size).toBe(2);
        expect(mocks.create).toHaveBeenCalledTimes(1);

        await renderMaterialSwatches(['grass', 'sand'], 'color', 2);

        expect(mocks.create).toHaveBeenCalledTimes(1);
    });

    it('returns an empty map without WebGL2', async () => {
        mocks.create.mockReturnValue(null);

        expect((await renderMaterialSwatches(['grass'], 'color')).size).toBe(0);
    });
});

describe('materialSwatchScene', () => {
    it('is a single-material scene without a settlement', () => {
        const scene = materialSwatchScene('sand', 'color');

        expect(scene.base).toBe('sand');
        expect(scene.materials).toEqual([]);
        expect(scene.settlement).toBeUndefined();
        expect(scene.mode).not.toBe('location');
    });
});

describe('renderMaterialSwatches in location mode', () => {
    it('draws each material texture directly, without a GL renderer', async () => {
        const out = await renderMaterialSwatches(['grass', 'sand'], 'color', 8, 'location');

        expect(out.size).toBe(2);
        expect(mocks.create).not.toHaveBeenCalled();
        expect(mocks.get).toHaveBeenCalledTimes(2);

        const urls = mocks.get.mock.calls.map((c) => (c as unknown[])[0]);

        expect(new Set(urls).size).toBe(2);
    });

    it('shows the texture through the paper in the parchment style', async () => {
        const drawImage = vi.fn();

        const ctx = { fillRect: vi.fn(), drawImage, save: vi.fn(), restore: vi.fn(), globalCompositeOperation: '' };

        HTMLCanvasElement.prototype.getContext = vi.fn(() => ctx) as never;

        const out = await renderMaterialSwatches(['grass', 'cobble'], 'ink', 8, 'location');

        expect(out.size).toBe(2);
        expect(drawImage).toHaveBeenCalledTimes(2);
        expect(ctx.globalCompositeOperation).toBe('multiply');
    });
});
