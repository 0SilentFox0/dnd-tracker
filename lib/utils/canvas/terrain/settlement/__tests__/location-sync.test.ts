import { beforeEach, describe, expect, it, vi } from 'vitest';

const pass = vi.hoisted(() => ({
    setScene: vi.fn(),
    setLabels: vi.fn(),
    setGround: vi.fn(),
    draw: vi.fn(),
    renderFull: vi.fn(),
    dispose: vi.fn(),
    animated: false,
}));

vi.mock('@/lib/utils/canvas/terrain/settlement/pass', () => ({ createSettlementPass: () => pass }));
vi.mock('@/lib/utils/canvas/terrain/settlement/ground-masks', () => ({
    settlementGround: () => ({ paint: () => {}, cut: () => {}, water: null }),
}));

import { createLocationSync } from '@/lib/utils/canvas/terrain/settlement/location-sync';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { emptyLocationScene } from '@/lib/utils/terrain/settlement/scene';

const make = () => createLocationSync({} as WebGL2RenderingContext, {} as WebGLVertexArrayObject);

beforeEach(() => {
    vi.clearAllMocks();
});

describe('createLocationSync', () => {
    const scene = { ...emptyLocationScene({ w: 1400, h: 1000 }, 1), stampLook: 'schematic' as const };

    it('knows its masks only after an upload and applies the ground when a stroke settles', () => {
        const sync = make();

        const set = createMaskSet(8, 8, 1);

        sync.setScene(scene, new Map());

        expect(sync.hasMasks(set)).toBe(false);

        sync.uploadMasks(set);

        expect(sync.hasMasks(set)).toBe(true);
        expect(pass.setGround).toHaveBeenLastCalledWith(expect.any(Function), undefined, expect.objectContaining({ settled: false }));

        sync.settle();

        expect(pass.setGround).toHaveBeenLastCalledWith(expect.any(Function), undefined, expect.objectContaining({ settled: true }));
    });

    it('an added house or tree leaves the painted ground and water alone', () => {
        const sync = make();

        const set = createMaskSet(8, 8, 1);

        sync.setScene(scene, new Map());
        sync.uploadMasks(set);
        sync.settle();
        pass.setGround.mockClear();

        const { settlement } = scene;

        sync.setScene({ ...scene, settlement: { ...settlement!, trees: [...settlement!.trees] } }, new Map());
        sync.settle();

        expect(pass.setGround).not.toHaveBeenCalled();

        // a stroke or its undo sends the masks again
        sync.uploadMasks(set);
        sync.settle();

        expect(pass.setGround).toHaveBeenLastCalledWith(expect.any(Function), undefined, expect.objectContaining({ settled: true }));

        pass.setGround.mockClear();
        sync.setScene({ ...scene, settlement: { ...settlement!, w: settlement!.w * 2 } }, new Map());

        expect(pass.setGround).toHaveBeenCalledTimes(1);
    });

    it('shows the first masks at once, however early they come', () => {
        const now = vi.spyOn(performance, 'now').mockReturnValue(5);

        const sync = make();

        sync.setScene(scene, new Map());
        sync.uploadMasks(createMaskSet(8, 8, 1));
        now.mockRestore();

        expect(pass.setGround).toHaveBeenCalledTimes(1);
    });

    it('refreshes the ground when the materials change', () => {
        const sync = make();

        sync.setScene(scene, new Map());
        sync.uploadMasks(createMaskSet(8, 8, 1));
        pass.setGround.mockClear();
        sync.setScene({ ...scene, materials: ['cobble'] }, new Map());

        expect(pass.setGround).toHaveBeenCalledTimes(1);
    });

    it('replays the labels onto a pass created later', () => {
        const sync = make();

        sync.setLabels({ north: 'N' });
        sync.setScene(scene, new Map());

        expect(pass.setLabels).toHaveBeenCalledWith({ north: 'N' });
    });
});
