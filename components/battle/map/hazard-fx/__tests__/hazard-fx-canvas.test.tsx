// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { HazardFxCanvas } from '../HazardFxCanvas';
import { createHazardRenderer } from '../renderer';

import type { BattleMapConfig } from '@/types/battle/grid';

const fx = vi.hoisted(() => ({ enabled: false, subscribe: vi.fn(() => () => {}) }));

vi.mock('@/lib/hooks/battle/fx/useFxEnabled', () => ({
    useFxEnabled: () => ({ enabled: fx.enabled }),
}));

vi.mock('@/lib/utils/canvas/ticker', () => ({ subscribe: fx.subscribe }));

vi.mock('../renderer', () => ({ createHazardRenderer: vi.fn() }));

vi.mock('../mask-texture', async (orig) => ({
    ...(await orig<typeof import('../mask-texture')>()),
    drawMasks: () => [{}, {}, {}],
}));

const create = vi.mocked(createHazardRenderer);

const fake = () => ({
    setMasks: vi.fn(),
    frame: vi.fn(),
    resize: vi.fn(),
    dispose: vi.fn(),
});

afterEach(cleanup);

beforeEach(() => create.mockReset());

const map = (terrain: BattleMapConfig['terrain']): BattleMapConfig => ({
    cols: 4,
    rows: 4,
    background: null,
    opacity: 0.3,
    terrain,
});

const fire = {
    '1:1': { kind: 'hazard' as const, damage: { dice: '1d6', type: 'fire' } },
};

describe('HazardFxCanvas', () => {
    it('renders nothing and reports not live without hazard cells', () => {
        const onLive = vi.fn();

        const { container } = render(
            <HazardFxCanvas map={map({})} isDM={false} phone={false} onLive={onLive} />
        );

        expect(container.querySelector('canvas')).toBeNull();
        expect(create).not.toHaveBeenCalled();
        expect(onLive).toHaveBeenLastCalledWith(false);
    });

    it('falls back to SVG when WebGL2 is unavailable', () => {
        create.mockReturnValue(null);

        const onLive = vi.fn();

        render(<HazardFxCanvas map={map(fire)} isDM phone={false} onLive={onLive} />);

        expect(onLive).not.toHaveBeenCalledWith(true);
        expect(onLive).toHaveBeenLastCalledWith(false);
    });

    it('goes live and paints one static frame when effects are off', () => {
        const r = fake();

        create.mockReturnValue(r);

        const onLive = vi.fn();

        const { container } = render(
            <HazardFxCanvas map={map(fire)} isDM phone={false} onLive={onLive} />
        );

        const canvas = container.querySelector('canvas');

        expect(canvas?.getAttribute('aria-hidden')).toBe('true');
        expect(canvas?.className).toContain('pointer-events-none');
        expect(onLive).toHaveBeenLastCalledWith(true);
        expect(r.setMasks).toHaveBeenCalledTimes(1);
        expect(r.frame).toHaveBeenCalledTimes(1);
        expect(r.frame.mock.calls[0][1]).toEqual({ dm: true, grid: [4, 4] });
    });

    it('passes dm=false to the shader for players', () => {
        const r = fake();

        create.mockReturnValue(r);

        render(<HazardFxCanvas map={map(fire)} isDM={false} phone={false} onLive={vi.fn()} />);

        expect(r.frame.mock.calls[0][1].dm).toBe(false);
    });

    it('disposes the renderer on unmount', () => {
        const r = fake();

        create.mockReturnValue(r);

        const { unmount } = render(
            <HazardFxCanvas map={map(fire)} isDM phone={false} onLive={vi.fn()} />
        );

        unmount();

        expect(r.dispose).toHaveBeenCalled();
    });

    it('draws at the pace of the other ambient canvases on any device', () => {
        create.mockReturnValue(fake());
        fx.enabled = true;

        render(
            <HazardFxCanvas
                map={map(fire)}
                isDM
                phone={false}
                onLive={vi.fn()}
            />
        );

        expect(fx.subscribe).toHaveBeenLastCalledWith(expect.any(Function), {
            fps: 30,
        });
        fx.enabled = false;
    });
});
