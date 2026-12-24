// @vitest-environment happy-dom
import { act, render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    mask: vi.fn(),
    create: vi.fn(),
    createSettlement: vi.fn(),
    reduced: vi.fn(() => false),
    subscribe: vi.fn(() => () => {}),
}));

vi.mock('@/lib/hooks/terrain', () => ({
    useWorldAnimMask: mocks.mask,
    useAnimMask: () => null,
}));
vi.mock('@/lib/hooks/common', async () => ({
    useReducedMotion: mocks.reduced,
    ...(await vi.importActual('@/lib/hooks/common/useWebglContext')),
}));
vi.mock('@/lib/utils/canvas/ticker', () => ({ subscribe: mocks.subscribe }));
vi.mock('@/lib/utils/canvas/terrain/world/anim-renderer', () => ({ createWorldAnimRenderer: mocks.create }));
vi.mock('@/lib/utils/canvas/terrain/settlement/anim-renderer', () => ({ createSettlementAnimRenderer: mocks.createSettlement }));
vi.mock('@/components/battle/map/art/animated-floor-renderer', () => ({ createAnimatedFloorRenderer: () => null }));

import { TerrainMapAnimLayer } from '../TerrainMapAnimLayer';

import { BAKE_TIME } from '@/lib/constants/terrain/world-channels';

const FORMATS = {
    'world-color': { kind: 'world', style: 'color', worldScale: 1 },
    'world-ink': { kind: 'world', style: 'ink', worldScale: 3 },
    legacy: { kind: 'legacy', style: 'color', worldScale: 1 },
    settlement: { kind: 'settlement', style: 'color', worldScale: 1, settlementLong: 1400 },
} as const;

const maskOf = (format: keyof typeof FORMATS) => ({ format: FORMATS[format], rgba: new Uint8ClampedArray(4), w: 1, h: 1 });

const renderer = () => ({ resize: vi.fn(), frame: vi.fn(), dispose: vi.fn() });

describe('TerrainMapAnimLayer', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.reduced.mockReturnValue(false);
        mocks.create.mockReturnValue(renderer());
        mocks.createSettlement.mockReturnValue({ ...renderer(), setSea: vi.fn() });
        vi.stubGlobal('Image', class {});
    });

    it('renders nothing without animUrl', () => {
        mocks.mask.mockReturnValue(null);

        const { container } = render(<TerrainMapAnimLayer animUrl={null} width={100} height={50} />);

        expect(container.firstChild).toBeNull();
    });

    it.each(['world-color', 'world-ink'] as const)('renders the world layer for %s', (format) => {
        mocks.mask.mockReturnValue(maskOf(format));

        const { container } = render(<TerrainMapAnimLayer animUrl="u" width={100} height={50} />);

        expect(container.querySelector('[data-terrain-world-anim]')).not.toBeNull();
        expect(mocks.create.mock.calls[0][1].style).toBe(format === 'world-ink' ? 'ink' : 'color');
        expect(mocks.create.mock.calls[0][1].worldScale).toBe(format === 'world-ink' ? 3 : 1);
    });

    it('keeps the legacy water layer for legacy masks', () => {
        mocks.mask.mockReturnValue(maskOf('legacy'));

        const { container } = render(<TerrainMapAnimLayer animUrl="u" width={100} height={50} />);

        expect(container.querySelector('[data-terrain-world-anim]')).toBeNull();
        expect(mocks.create).not.toHaveBeenCalled();
    });

    it('draws one static frame with reduced motion', () => {
        const r = renderer();

        mocks.create.mockReturnValue(r);
        mocks.reduced.mockReturnValue(true);
        mocks.mask.mockReturnValue(maskOf('world-color'));

        render(<TerrainMapAnimLayer animUrl="u" width={100} height={50} />);

        expect(r.frame).toHaveBeenCalledTimes(1);
        expect(r.frame).toHaveBeenCalledWith(BAKE_TIME);
        expect(mocks.subscribe).not.toHaveBeenCalled();
    });

    it('animates through the ticker otherwise', () => {
        mocks.mask.mockReturnValue(maskOf('world-color'));

        render(<TerrainMapAnimLayer animUrl="u" width={100} height={50} />);

        expect(mocks.subscribe).toHaveBeenCalledWith(expect.any(Function), { fps: 24 });
    });

    it('drops the canvas without webgl2', async () => {
        mocks.create.mockReturnValue(null);
        mocks.mask.mockReturnValue(maskOf('world-ink'));

        const { container } = render(<TerrainMapAnimLayer animUrl="u" width={100} height={50} />);

        await act(async () => {
            await Promise.resolve();
        });

        expect(container.querySelector('canvas')).toBeNull();
        expect(mocks.subscribe).not.toHaveBeenCalled();
    });

    it('renders the settlement layer for a settlement mask, not the world one', () => {
        mocks.mask.mockReturnValue(maskOf('settlement'));

        const { container } = render(<TerrainMapAnimLayer animUrl="u" width={100} height={50} />);

        expect(container.querySelector('[data-terrain-settlement-anim]')).not.toBeNull();
        expect(container.querySelector('[data-terrain-world-anim]')).toBeNull();
        expect(mocks.create).not.toHaveBeenCalled();
        expect(mocks.createSettlement.mock.calls[0][1].su).toEqual({ w: 1400, h: 1400 });
    });

    it('draws one static settlement frame with reduced motion', () => {
        const r = { ...renderer(), setSea: vi.fn() };

        mocks.createSettlement.mockReturnValue(r);
        mocks.reduced.mockReturnValue(true);
        mocks.mask.mockReturnValue(maskOf('settlement'));

        render(<TerrainMapAnimLayer animUrl="u" width={100} height={50} />);

        expect(r.frame).toHaveBeenCalledTimes(1);
        expect(r.frame).toHaveBeenCalledWith(BAKE_TIME);
        expect(mocks.subscribe).not.toHaveBeenCalled();
    });

    it('drops the settlement canvas without webgl2', async () => {
        mocks.createSettlement.mockReturnValue(null);
        mocks.mask.mockReturnValue(maskOf('settlement'));

        const { container } = render(<TerrainMapAnimLayer animUrl="u" width={100} height={50} />);

        await act(async () => {
            await Promise.resolve();
        });

        expect(container.querySelector('canvas')).toBeNull();
    });

    describe.each([
        ['world-color', mocks.create],
        ['settlement', mocks.createSettlement],
    ] as const)('when the %s layer loses its WebGL context', (format, create) => {
        const setup = () => {
            const [first, second] = [0, 1].map(() => ({ ...renderer(), setSea: vi.fn() }));

            create.mockReset().mockReturnValueOnce(first).mockReturnValueOnce(second);
            mocks.mask.mockReturnValue(maskOf(format));

            const { container } = render(<TerrainMapAnimLayer animUrl="u" width={100} height={50} />);

            const canvas = container.querySelector('canvas') as HTMLCanvasElement;

            const fire = (type: string) => act(() => void canvas.dispatchEvent(new Event(type, { cancelable: true })));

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
    });
});
