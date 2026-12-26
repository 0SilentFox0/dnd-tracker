import { beforeEach, describe, expect, it, vi } from 'vitest';

const pass = vi.hoisted(() => ({
    setScene: vi.fn(),
    setLabels: vi.fn(),
    setGround: vi.fn(),
    touchGround: vi.fn(),
    setPaintedWater: vi.fn(),
    draw: vi.fn(),
    renderFull: vi.fn(),
    dispose: vi.fn(),
    animated: false,
}));

const ground = vi.hoisted(() => ({ setSource: vi.fn(), follow: vi.fn((): number[][] | null => null), touch: vi.fn(() => [1, 2, 3, 4]), paint: vi.fn(), cut: vi.fn(), water: vi.fn(() => null) }));

vi.mock('@/lib/utils/canvas/terrain/settlement/render/pass', () => ({ createSettlementPass: () => pass }));
vi.mock('@/lib/utils/canvas/terrain/settlement/ground-masks', () => ({ createSettlementGround: () => ground }));

import { createLocationSync } from '@/lib/utils/canvas/terrain/settlement/render/location-sync';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { emptyLocationScene } from '@/lib/utils/terrain/settlement/scene';

const make = () => createLocationSync({} as WebGL2RenderingContext, {} as WebGLVertexArrayObject, { run: () => null });

const RECT = { x0: 1, y0: 1, x1: 3, y1: 3 };

beforeEach(() => {
    vi.clearAllMocks();
});

describe('createLocationSync', () => {
    const scene = { ...emptyLocationScene({ w: 1400, h: 1000 }, 1), stampLook: 'schematic' as const };

    function opened() {
        const sync = make();

        const set = createMaskSet(8, 8, 1);

        sync.setScene(scene, new Map());
        sync.uploadMasks(set);
        vi.clearAllMocks();

        return { sync, set };
    }

    it('knows its masks only after an upload, and then reads them whole', () => {
        const sync = make();

        const set = createMaskSet(8, 8, 1);

        sync.setScene(scene, new Map());

        expect(sync.hasMasks(set)).toBe(false);
        expect(ground.setSource).not.toHaveBeenCalled();

        sync.uploadMasks(set);

        expect(sync.hasMasks(set)).toBe(true);
        expect(pass.setGround).toHaveBeenCalledWith(ground);
        expect(ground.setSource).toHaveBeenCalledWith(expect.objectContaining({ set, scene, style: 'color' }));
        expect(pass.touchGround).toHaveBeenLastCalledWith(null);
        expect(pass.setPaintedWater).toHaveBeenCalledTimes(1);
    });

    it('a stroke paints only its part and leaves the water until it settles', () => {
        const { sync, set } = opened();

        sync.uploadMasks(set, RECT, [0]);

        expect(ground.touch).toHaveBeenCalledWith(RECT, [0]);
        expect(pass.touchGround).toHaveBeenLastCalledWith([1, 2, 3, 4]);
        expect(ground.setSource).not.toHaveBeenCalled();
        expect(pass.setPaintedWater).not.toHaveBeenCalled();

        sync.settle();

        expect(pass.setPaintedWater).toHaveBeenCalledTimes(1);
    });

    it('masks of another set, or without a rect, are read whole', () => {
        const { sync, set } = opened();

        sync.uploadMasks(set);
        sync.uploadMasks(createMaskSet(8, 8, 1), RECT, [0]);

        expect(ground.setSource).toHaveBeenCalledTimes(2);
        expect(ground.touch).not.toHaveBeenCalled();
    });

    it('an added house or tree leaves the painted ground alone', () => {
        const { sync } = opened();

        const { settlement } = scene;

        sync.setScene({ ...scene, settlement: { ...settlement!, trees: [...settlement!.trees] } }, new Map());
        sync.settle();

        expect(pass.touchGround).not.toHaveBeenCalled();

        sync.setScene({ ...scene, settlement: { ...settlement!, w: settlement!.w * 2 } }, new Map());

        expect(ground.follow).toHaveBeenCalledTimes(1);
        expect(pass.touchGround).toHaveBeenCalledWith(null);
    });

    it('paints only the parts of the materials that are others or whose picture has arrived', () => {
        const { sync } = opened();

        const next = { ...scene, materials: ['cobble'] };

        const picture = {} as TexImageSource;

        ground.follow.mockReturnValueOnce([[1, 2, 3, 4], [5, 6, 7, 8]]).mockReturnValueOnce([]);
        sync.setScene(next, new Map());

        expect(ground.follow).toHaveBeenLastCalledWith(next, []);
        expect(pass.touchGround.mock.calls).toEqual([[[1, 2, 3, 4]], [[5, 6, 7, 8]]]);
        expect(pass.setPaintedWater).toHaveBeenCalledTimes(1);

        sync.setScene(next, new Map([['/cobble.webp', picture]]));

        expect(ground.follow).toHaveBeenLastCalledWith(next, ['/cobble.webp']);

        sync.setScene(next, new Map([['/cobble.webp', picture]]));

        expect(ground.follow).toHaveBeenCalledTimes(2);
        expect(ground.setSource).not.toHaveBeenCalled();
        expect(pass.touchGround).toHaveBeenCalledTimes(2);
    });

    it('replays the labels onto a pass created later', () => {
        const sync = make();

        sync.setLabels({ north: 'N' });
        sync.setScene(scene, new Map());

        expect(pass.setLabels).toHaveBeenCalledWith({ north: 'N' });
    });
});
