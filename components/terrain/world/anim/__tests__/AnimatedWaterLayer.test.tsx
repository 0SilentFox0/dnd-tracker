// @vitest-environment happy-dom
import { act, render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    create: vi.fn(),
    ambient: vi.fn(() => true),
    images: vi.fn(),
    subscribe: vi.fn(() => () => {}),
}));

vi.mock('@/components/battle/map/art/animated-floor-renderer', () => ({
    createAnimatedFloorRenderer: mocks.create,
}));
vi.mock('@/lib/hooks/common', async () => ({
    useAmbientMotion: mocks.ambient,
    ...(await vi.importActual('@/lib/hooks/common/canvas/useWebglContext')),
}));
vi.mock('@/lib/hooks/terrain', () => ({
    useAnimMask: mocks.images,
}));
vi.mock('@/lib/utils/canvas/ticker', () => ({ subscribe: mocks.subscribe }));

import { AnimatedWaterLayer } from '../AnimatedWaterLayer';

import type { WorldAnimMask } from '@/lib/hooks/terrain';

const renderer = () => ({
    resize: vi.fn(),
    setLayers: vi.fn(),
    frame: vi.fn(),
    dispose: vi.fn(),
});

const mask = { rgba: new Uint8ClampedArray(4), w: 1, h: 1 } as WorldAnimMask;

describe('AnimatedWaterLayer', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.ambient.mockReturnValue(true);
        mocks.images.mockReturnValue({ mask: {}, texture: {} });
    });

    it('removes the canvas when webgl2 is unavailable', async () => {
        mocks.create.mockReturnValue(null);

        const { container } = render(
            <AnimatedWaterLayer mask={mask} width={100} height={50} />
        );

        await act(async () => {
            await Promise.resolve();
        });

        expect(mocks.create).toHaveBeenCalled();
        expect(container.querySelector('canvas')).toBeNull();
        expect(mocks.subscribe).not.toHaveBeenCalled();
    });

    it('animates through the ticker', () => {
        const r = renderer();

        mocks.create.mockReturnValue(r);

        render(<AnimatedWaterLayer mask={mask} width={100} height={50} />);

        expect(r.setLayers).toHaveBeenCalled();
        expect(mocks.subscribe).toHaveBeenCalled();
    });

    it('draws a single static frame where nothing should move', () => {
        const r = renderer();

        mocks.create.mockReturnValue(r);
        mocks.ambient.mockReturnValue(false);

        render(<AnimatedWaterLayer mask={mask} width={100} height={50} />);

        expect(r.frame).toHaveBeenCalledTimes(1);
        expect(mocks.subscribe).not.toHaveBeenCalled();
    });

    it('disposes the renderer on unmount', () => {
        const r = renderer();

        mocks.create.mockReturnValue(r);

        const view = render(
            <AnimatedWaterLayer mask={mask} width={100} height={50} />
        );

        act(() => view.unmount());

        expect(r.dispose).toHaveBeenCalled();
    });

    it('hides itself while the WebGL context is lost and starts over when it is back', () => {
        const [first, second] = [renderer(), renderer()];

        mocks.create
            .mockReset()
            .mockReturnValueOnce(first)
            .mockReturnValueOnce(second);

        const { container } = render(
            <AnimatedWaterLayer mask={mask} width={100} height={50} />
        );

        const canvas = container.querySelector('canvas') as HTMLCanvasElement;

        const fire = (type: string) =>
            act(
                () =>
                    void canvas.dispatchEvent(
                        new Event(type, { cancelable: true })
                    )
            );

        fire('webglcontextlost');

        expect(canvas.className).toContain('invisible');
        expect(first.dispose).toHaveBeenCalledTimes(1);

        fire('webglcontextrestored');

        expect(canvas.className).not.toContain('invisible');
        expect(second.setLayers).toHaveBeenCalledTimes(1);
    });
});
