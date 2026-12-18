// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    create: vi.fn(),
    load: vi.fn(async () => true),
}));

vi.mock('../renderer', () => ({ createTerrainRenderer: mocks.create }));
vi.mock('../assets', () => ({
    createTerrainAssetCache: () => ({ textures: new Set(), stamps: new Map(), roofs: new Map(), loader: {} }),
    loadTerrainAssets: mocks.load,
}));

import { renderMaterialSwatches, resetSwatchCache } from '../swatches';

const fakeRenderer = () => ({
    readPixels: vi.fn(() => ({ width: 2, height: 2 })),
    dispose: vi.fn(),
});

beforeEach(() => {
    resetSwatchCache();
    mocks.create.mockReset();
    mocks.load.mockClear();

    HTMLCanvasElement.prototype.getContext = vi.fn(() => ({ putImageData: vi.fn(), getExtension: () => null })) as never;
    HTMLCanvasElement.prototype.toDataURL = vi.fn(() => 'data:image/webp;base64,XX');
});

describe('renderMaterialSwatches', () => {
    it('renders one swatch per id with a single renderer and caches them', async () => {
        const renderer = fakeRenderer();

        mocks.create.mockReturnValue(renderer);

        const first = await renderMaterialSwatches(['grass', 'sand'], 'color', 2);

        expect(first.get('grass')).toBe('data:image/webp;base64,XX');
        expect(first.size).toBe(2);
        expect(mocks.create).toHaveBeenCalledTimes(1);
        expect(renderer.dispose).toHaveBeenCalled();

        await renderMaterialSwatches(['grass', 'sand'], 'color', 2);

        expect(mocks.create).toHaveBeenCalledTimes(1);
    });

    it('returns an empty map without WebGL2', async () => {
        mocks.create.mockReturnValue(null);

        expect((await renderMaterialSwatches(['grass'], 'color')).size).toBe(0);
    });
});
