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

import {
    renderStylePreviews,
    resetStylePreviewCache,
    STYLE_PREVIEW_PX,
    stylePreviewKey,
    stylePreviewScene,
} from '../style-previews';

const spec = { style: 'color', look: 'painted', tone: 'inkarnate', scale: 1 } as const;

const fakeRenderer = () => ({
    readPixels: vi.fn(() => ({ width: 2, height: 2 })),
    uploadMasks: vi.fn(),
    settle: vi.fn(),
    dispose: vi.fn(),
});

beforeEach(() => {
    resetStylePreviewCache();
    mocks.create.mockReset();
    mocks.load.mockClear();

    HTMLCanvasElement.prototype.getContext = vi.fn(() => ({ putImageData: vi.fn(), getExtension: () => null })) as never;
    HTMLCanvasElement.prototype.toDataURL = vi.fn(() => 'data:image/webp;base64,XX');
});

describe('stylePreviewKey', () => {
    it('joins style, look, tone and scale', () => {
        expect(stylePreviewKey(spec)).toBe('color|painted|inkarnate|1');
        expect(stylePreviewKey({ ...spec, tone: 'bright', scale: 3 })).toBe('color|painted|bright|3');
    });
});

describe('stylePreviewScene', () => {
    it('is deterministic and carries look, tone and scale', () => {
        const a = stylePreviewScene({ ...spec, scale: 2 });

        expect(a).toEqual(stylePreviewScene({ ...spec, scale: 2 }));
        expect(a.size).toEqual({ w: STYLE_PREVIEW_PX.w * 4, h: STYLE_PREVIEW_PX.h * 4 });
        expect(a.worldScale).toBe(2);
        expect(a.stampLook).toBe('painted');
        expect(a.stamps).toHaveLength(14);
        expect(a.paths).toHaveLength(1);
        expect(a.labels).toHaveLength(1);
    });

    it('draws more and smaller symbols as the world scale grows', () => {
        const small = stylePreviewScene({ ...spec, scale: 1 });

        const large = stylePreviewScene({ ...spec, scale: 4 });

        expect(large.stamps.length).toBeGreaterThan(small.stamps.length);
        expect(large.stamps[0].s).toBeLessThan(small.stamps[0].s);
    });

    it('uses schematic stamps for the schematic look', () => {
        expect(stylePreviewScene({ ...spec, look: 'schematic' }).stamps.map((s) => s.t)).toContain('tree');
    });
});

describe('renderStylePreviews', () => {
    it('renders each spec once with one renderer and caches', async () => {
        const renderer = fakeRenderer();

        mocks.create.mockReturnValue(renderer);

        const specs = [spec, { ...spec, look: 'schematic' as const }];

        expect((await renderStylePreviews(specs)).size).toBe(2);
        expect(mocks.create).toHaveBeenCalledTimes(1);
        expect(renderer.readPixels).toHaveBeenCalledWith(STYLE_PREVIEW_PX.w, STYLE_PREVIEW_PX.h);

        await renderStylePreviews(specs);

        expect(mocks.create).toHaveBeenCalledTimes(1);
    });

    it('returns an empty map without WebGL2', async () => {
        mocks.create.mockReturnValue(null);

        expect((await renderStylePreviews([spec])).size).toBe(0);
    });
});
