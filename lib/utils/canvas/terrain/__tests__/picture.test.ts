// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { bakeAnimMask, bakeTerrainImage } from '../bake';
import { createPictureDesk } from '../picture';

import { emptyScene } from '@/lib/utils/terrain/scene';
import { emptyWorldScene } from '@/lib/utils/terrain/world/scene';

const create = vi.hoisted(() => vi.fn());

vi.mock('../renderer', () => ({ createTerrainRenderer: create }));
vi.mock('../bake', () => ({ bakeTerrainImage: vi.fn(), bakeAnimMask: vi.fn() }));
vi.mock('@/lib/utils/common/image-decode', () => ({ loadImage: vi.fn(async () => ({})) }));

const subject = { scene: emptyScene('location', { w: 64, h: 48 }, 'color', 1, 'grass'), masks: { w: 1, h: 1, data: [] } };

const picture = { width: 64, height: 48 } as ImageData;

const BAKED = { topAlpha: { w: 1, h: 1, data: new Uint8Array(1) }, water: null };

function fakeRenderer() {
    return {
        warm: () => Promise.resolve(),
        setScene: vi.fn(),
        setSettlementLabels: vi.fn(),
        setStamps: vi.fn(),
        uploadMasks: vi.fn(),
        settleAsync: vi.fn(() => Promise.resolve()),
        prepareStamps: vi.fn(() => Promise.resolve()),
        readPixels: vi.fn(() => picture),
        settlementBake: () => BAKED,
        dispose: vi.fn(),
    };
}

describe('createPictureDesk', () => {
    beforeEach(() => vi.clearAllMocks());

    it('draws one picture after another with one renderer', async () => {
        const renderer = fakeRenderer();

        create.mockReturnValue(renderer);

        let settle = () => undefined as void;

        renderer.settleAsync.mockReturnValueOnce(new Promise((resolve) => (settle = resolve)));

        const desk = createPictureDesk(vi.fn());

        const both = Promise.all([desk.preview(subject), desk.preview(subject)]);

        await vi.waitFor(() => expect(renderer.settleAsync).toHaveBeenCalled());
        await new Promise((resolve) => setTimeout(resolve, 5));

        expect(renderer.setScene).toHaveBeenCalledTimes(1);

        settle();

        expect(await both).toEqual([picture, picture]);
        expect(create).toHaveBeenCalledTimes(1);
        expect(renderer.readPixels).toHaveBeenCalledWith(64, 48, { topAlpha: false });
    });

    it('bakes the image, then the mask under what stands on the ground', async () => {
        const renderer = fakeRenderer();

        const image = { blob: new Blob(['x']), w: 1, h: 1, step: 0 };

        const anim = new Blob(['y']);

        create.mockReturnValue(renderer);
        vi.mocked(bakeTerrainImage).mockResolvedValue(image);
        vi.mocked(bakeAnimMask).mockResolvedValue(anim);

        expect(await createPictureDesk(vi.fn()).bake({ ...subject, labels: { north: 'N' } })).toEqual({ image, anim });
        expect(renderer.setSettlementLabels).toHaveBeenCalledWith({ north: 'N' });
        expect(bakeAnimMask).toHaveBeenCalledWith(subject.scene, subject.masks, BAKED);
    });

    it('a warm-up loads everything before the picture asks, on the same renderer', async () => {
        const renderer = fakeRenderer();

        create.mockReturnValue(renderer);

        const desk = createPictureDesk(vi.fn());

        const warm = desk.warm(subject.scene);

        const image = desk.preview(subject);

        await warm;

        expect(renderer.setStamps).toHaveBeenCalledTimes(1);
        expect(renderer.readPixels).not.toHaveBeenCalled();
        expect(await image).toBe(picture);
        expect(create).toHaveBeenCalledTimes(1);
        expect(renderer.setScene.mock.calls.map(([, loaded]) => loaded.size)).toEqual([expect.any(Number), 0]);
    });

    it('the stamps of a world get ready in parts before its picture is read', async () => {
        const renderer = fakeRenderer();

        create.mockReturnValue(renderer);

        let done = () => undefined as void;

        renderer.prepareStamps.mockReturnValueOnce(new Promise((resolve) => (done = resolve)));

        const image = createPictureDesk(vi.fn()).preview({ ...subject, scene: emptyWorldScene({ w: 64, h: 48 }, 'color', 1) });

        await vi.waitFor(() => expect(renderer.prepareStamps).toHaveBeenCalled());
        expect(renderer.readPixels).not.toHaveBeenCalled();

        done();

        expect(await image).toBe(picture);
    });

    it('a warm-up given up leaves the renderer alone, a failed one is left to the picture', async () => {
        const [first, second] = [fakeRenderer(), fakeRenderer()];

        let compiled = () => undefined as void;

        first.warm = () => new Promise((resolve) => (compiled = resolve));
        create.mockReturnValueOnce(first).mockReturnValueOnce(second);

        const desk = createPictureDesk(vi.fn());

        let gone = false;

        const warm = desk.warm(subject.scene, () => gone);

        await vi.waitFor(() => expect(create).toHaveBeenCalledTimes(1));
        gone = true;
        desk.release();
        compiled();
        await warm;

        expect(first.setScene).not.toHaveBeenCalled();

        second.setScene.mockImplementationOnce(() => {
            throw new Error('lost');
        });
        create.mockReturnValue(fakeRenderer());

        await expect(desk.warm(subject.scene)).resolves.toBeUndefined();
        expect(second.dispose).toHaveBeenCalled();
        expect(await desk.preview(subject)).toBe(picture);
    });

    it('starts with a new renderer after a failure, and gives null without one', async () => {
        const broken = fakeRenderer();

        broken.readPixels.mockImplementation(() => {
            throw new Error('lost');
        });
        create.mockReturnValueOnce(broken).mockReturnValueOnce(fakeRenderer()).mockReturnValue(null);

        const desk = createPictureDesk(vi.fn());

        await expect(desk.preview(subject)).rejects.toThrow('lost');
        expect(broken.dispose).toHaveBeenCalled();
        expect(await desk.preview(subject)).toBe(picture);

        desk.release();

        expect(await desk.bake(subject)).toBeNull();
    });
});
