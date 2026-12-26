// @vitest-environment happy-dom
import { StrictMode } from 'react';
import { act, render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    mask: vi.fn(),
    create: vi.fn(),
    createSettlement: vi.fn(),
    createFloor: vi.fn(),
    images: vi.fn(),
    ambient: vi.fn(() => true),
    subscribe: vi.fn(() => () => {}),
}));

vi.mock('@/lib/hooks/terrain', () => ({
    useWorldAnimMask: mocks.mask,
    useAnimMask: mocks.images,
}));
vi.mock('@/lib/hooks/common', async () => ({
    useAmbientMotion: mocks.ambient,
    ...(await vi.importActual('@/lib/hooks/common/canvas/useWebglContext')),
}));
vi.mock('@/lib/utils/canvas/ticker', () => ({ subscribe: mocks.subscribe }));
vi.mock('@/lib/utils/canvas/terrain/world/anim-renderer', () => ({
    createWorldAnimRenderer: mocks.create,
}));
vi.mock('@/lib/utils/canvas/terrain/settlement/water/anim-renderer', () => ({
    createSettlementAnimRenderer: mocks.createSettlement,
}));
vi.mock('@/components/battle/map/art/animated-floor-renderer', () => ({
    createAnimatedFloorRenderer: mocks.createFloor,
}));

import { TerrainMapAnimLayer } from '../TerrainMapAnimLayer';

import { BAKE_TIME } from '@/lib/constants/terrain/world-channels';

const FORMATS = {
    'world-color': { kind: 'world', style: 'color', worldScale: 1 },
    'world-ink': { kind: 'world', style: 'ink', worldScale: 3 },
    legacy: { kind: 'legacy', style: 'color', worldScale: 1 },
    settlement: {
        kind: 'settlement',
        style: 'color',
        worldScale: 1,
        settlementLong: 1400,
    },
} as const;

const maskOf = (format: keyof typeof FORMATS) => ({
    format: FORMATS[format],
    rgba: new Uint8ClampedArray(4),
    w: 1,
    h: 1,
});

const renderer = () => ({ resize: vi.fn(), frame: vi.fn(), dispose: vi.fn() });

describe('TerrainMapAnimLayer', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.ambient.mockReturnValue(true);
        mocks.create.mockReturnValue(renderer());
        mocks.createFloor.mockReturnValue(null);
        mocks.images.mockReturnValue(null);
        mocks.createSettlement.mockReturnValue({
            ...renderer(),
            setSea: vi.fn(),
        });
        vi.stubGlobal('Image', class {});
    });

    it('renders nothing without animUrl', () => {
        mocks.mask.mockReturnValue(null);

        const { container } = render(
            <TerrainMapAnimLayer animUrl={null} width={100} height={50} />
        );

        expect(container.firstChild).toBeNull();
    });

    it.each(['world-color', 'world-ink'] as const)(
        'renders the world layer for %s',
        (format) => {
            mocks.mask.mockReturnValue(maskOf(format));

            const { container } = render(
                <TerrainMapAnimLayer animUrl="u" width={100} height={50} />
            );

            expect(
                container.querySelector('[data-terrain-world-anim]')
            ).not.toBeNull();
            expect(mocks.create.mock.calls[0][1].style).toBe(
                format === 'world-ink' ? 'ink' : 'color'
            );
            expect(mocks.create.mock.calls[0][1].worldScale).toBe(
                format === 'world-ink' ? 3 : 1
            );
        }
    );

    it('keeps the legacy water layer for legacy masks', () => {
        mocks.mask.mockReturnValue(maskOf('legacy'));

        const { container } = render(
            <TerrainMapAnimLayer animUrl="u" width={100} height={50} />
        );

        expect(container.querySelector('[data-terrain-world-anim]')).toBeNull();
        expect(mocks.create).not.toHaveBeenCalled();
    });

    it('draws one static frame where nothing should move', () => {
        const r = renderer();

        mocks.create.mockReturnValue(r);
        mocks.ambient.mockReturnValue(false);
        mocks.mask.mockReturnValue(maskOf('world-color'));

        render(<TerrainMapAnimLayer animUrl="u" width={100} height={50} />);

        expect(r.frame).toHaveBeenCalledTimes(1);
        expect(r.frame).toHaveBeenCalledWith(BAKE_TIME);
        expect(mocks.subscribe).not.toHaveBeenCalled();
    });

    it('animates through the ticker otherwise', () => {
        mocks.mask.mockReturnValue(maskOf('world-color'));

        render(<TerrainMapAnimLayer animUrl="u" width={100} height={50} />);

        expect(mocks.subscribe).toHaveBeenCalledWith(expect.any(Function), {
            fps: 24,
        });
    });

    it('drops the canvas without webgl2', async () => {
        mocks.create.mockReturnValue(null);
        mocks.mask.mockReturnValue(maskOf('world-ink'));

        const { container } = render(
            <TerrainMapAnimLayer animUrl="u" width={100} height={50} />
        );

        await act(async () => {
            await Promise.resolve();
        });

        expect(container.querySelector('canvas')).toBeNull();
        expect(mocks.subscribe).not.toHaveBeenCalled();
    });

    it('renders the settlement layer for a settlement mask, not the world one', () => {
        mocks.mask.mockReturnValue(maskOf('settlement'));

        const { container } = render(
            <TerrainMapAnimLayer animUrl="u" width={100} height={50} />
        );

        expect(
            container.querySelector('[data-terrain-settlement-anim]')
        ).not.toBeNull();
        expect(container.querySelector('[data-terrain-world-anim]')).toBeNull();
        expect(mocks.create).not.toHaveBeenCalled();
        expect(mocks.createSettlement.mock.calls[0][1].su).toEqual({
            w: 1400,
            h: 1400,
        });
    });

    it('draws one static settlement frame where nothing should move', () => {
        const r = { ...renderer(), setSea: vi.fn() };

        mocks.createSettlement.mockReturnValue(r);
        mocks.ambient.mockReturnValue(false);
        mocks.mask.mockReturnValue(maskOf('settlement'));

        render(<TerrainMapAnimLayer animUrl="u" width={100} height={50} />);

        expect(r.frame).toHaveBeenCalledTimes(1);
        expect(r.frame).toHaveBeenCalledWith(BAKE_TIME);
        expect(mocks.subscribe).not.toHaveBeenCalled();
    });

    it('drops the settlement canvas without webgl2', async () => {
        mocks.createSettlement.mockReturnValue(null);
        mocks.mask.mockReturnValue(maskOf('settlement'));

        const { container } = render(
            <TerrainMapAnimLayer animUrl="u" width={100} height={50} />
        );

        await act(async () => {
            await Promise.resolve();
        });

        expect(container.querySelector('canvas')).toBeNull();
    });

    describe.each([
        ['world-color', mocks.create],
        ['settlement', mocks.createSettlement],
    ] as const)(
        'when the %s layer loses its WebGL context',
        (format, create) => {
            const setup = () => {
                const [first, second] = [0, 1].map(() => ({
                    ...renderer(),
                    setSea: vi.fn(),
                }));

                create
                    .mockReset()
                    .mockReturnValueOnce(first)
                    .mockReturnValueOnce(second);
                mocks.mask.mockReturnValue(maskOf(format));

                const { container } = render(
                    <TerrainMapAnimLayer animUrl="u" width={100} height={50} />
                );

                const canvas = container.querySelector(
                    'canvas'
                ) as HTMLCanvasElement;

                const fire = (type: string) =>
                    act(
                        () =>
                            void canvas.dispatchEvent(
                                new Event(type, { cancelable: true })
                            )
                    );

                return { first, second, canvas, fire };
            };

            it('shows the picture below until the context is back, then animates again', () => {
                const { first, second, canvas, fire } = setup();

                fire('webglcontextlost');

                expect(canvas.isConnected).toBe(true);
                expect(canvas.className).toContain('invisible');
                expect(first.dispose).toHaveBeenCalledTimes(1);
                expect(create).toHaveBeenCalledTimes(1);

                mocks.subscribe.mockClear();
                fire('webglcontextrestored');

                expect(canvas.className).not.toContain('invisible');
                expect(second.frame).toHaveBeenCalledWith(BAKE_TIME);
                expect(mocks.subscribe).toHaveBeenCalledTimes(1);
            });
        }
    );

    describe.each([
        ['world-color', mocks.create],
        ['legacy', mocks.createFloor],
    ] as const)(
        'the %s layer gives its WebGL context back with the renderer',
        (format, create) => {
            beforeEach(() => {
                const given = new WeakSet<HTMLCanvasElement>();

                create
                    .mockReset()
                    .mockImplementation((canvas: HTMLCanvasElement) =>
                        given.has(canvas)
                            ? null
                            : {
                                  ...renderer(),
                                  setLayers: vi.fn(),
                                  dispose: () => void given.add(canvas),
                              }
                    );
                mocks.mask.mockReturnValue(maskOf(format));
                mocks.images.mockReturnValue({ mask: {}, texture: {} });
            });

            const settled = async (container: HTMLElement) => {
                await act(async () => {
                    await Promise.resolve();
                });

                return container.querySelector('canvas');
            };

            it('and goes on in a new canvas after the map changes its size', async () => {
                const { container, rerender } = render(
                    <TerrainMapAnimLayer animUrl="u" width={100} height={50} />
                );

                mocks.subscribe.mockClear();
                rerender(
                    <TerrainMapAnimLayer animUrl="u" width={100} height={80} />
                );

                expect(await settled(container)).not.toBeNull();
                expect(mocks.subscribe).toHaveBeenCalledTimes(1);
            });

            it('and survives the double mount of StrictMode', async () => {
                const { container } = render(
                    <TerrainMapAnimLayer animUrl="u" width={100} height={50} />,
                    { wrapper: StrictMode }
                );

                expect(await settled(container)).not.toBeNull();
            });
        }
    );
});
