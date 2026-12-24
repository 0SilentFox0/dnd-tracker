// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/utils/terrain/generate/world/preview', () => ({
    renderWorldPreview: () => ({ width: 1, height: 1, data: new Uint8ClampedArray(4) }),
}));

import { GenerateWorldDialog } from '../GenerateWorldDialog';

const scene = { size: { w: 1, h: 1 } };

describe('GenerateWorldDialog', () => {
    const generate = vi.fn(() => ({ scene, masks: { w: 1, h: 1, data: [] } }) as never);

    let seeds: number[];

    const dialog = (extra: Partial<{ onAccept: () => void }> = {}) => ({
        open: true,
        onOpenChange: vi.fn(),
        onStop: vi.fn(),
        onAccept: extra.onAccept ?? vi.fn(),
        generate,
        initialSeed: () => seeds.shift() ?? 99,
    });

    afterEach(cleanup);

    beforeEach(() => {
        vi.clearAllMocks();
        vi.useFakeTimers();
        seeds = [11, 22, 33];
    });

    it('"another variant" changes the seed and regenerates the preview', async () => {
        render(<GenerateWorldDialog dialog={dialog()} size={{ w: 3000, h: 2000 }} />);

        await act(() => vi.runAllTimersAsync());

        expect(generate).toHaveBeenLastCalledWith(
            expect.objectContaining({ seed: 11, size: { w: 768, h: 512 } }),
            expect.any(AbortSignal)
        );

        fireEvent.click(screen.getByRole('button', { name: /another/ }));

        await act(() => vi.runAllTimersAsync());

        expect(generate).toHaveBeenLastCalledWith(expect.objectContaining({ seed: 22 }), expect.any(AbortSignal));
    });

    it('opens the editor with the chosen seed and style', async () => {
        const onAccept = vi.fn();

        render(<GenerateWorldDialog dialog={dialog({ onAccept })} size={{ w: 300, h: 200 }} />);

        await act(() => vi.runAllTimersAsync());

        const form = document.getElementById('generate-world-form');

        if (!form) throw new Error('no form');

        fireEvent.submit(form);

        expect(onAccept).toHaveBeenCalledWith({ seed: 11, style: 'color', extra: { worldScale: 3, clouds: true, settlements: true } });
    });

    it('passes clouds:false when the clouds switch is off', async () => {
        const onAccept = vi.fn();

        render(<GenerateWorldDialog dialog={dialog({ onAccept })} size={{ w: 300, h: 200 }} />);

        await act(() => vi.runAllTimersAsync());

        fireEvent.click(screen.getAllByRole('switch')[0]);

        await act(() => vi.runAllTimersAsync());

        expect(generate).toHaveBeenLastCalledWith(expect.objectContaining({ extra: expect.objectContaining({ clouds: false }) }), expect.any(AbortSignal));

        const form = document.getElementById('generate-world-form');

        if (!form) throw new Error('no form');

        fireEvent.submit(form);

        expect(onAccept).toHaveBeenCalledWith(expect.objectContaining({ extra: expect.objectContaining({ clouds: false }) }));
    });

    it('passes settlements:false when the settlements switch is off', async () => {
        render(<GenerateWorldDialog dialog={dialog()} size={{ w: 300, h: 200 }} />);

        await act(() => vi.runAllTimersAsync());

        fireEvent.click(screen.getAllByRole('switch')[1]);

        await act(() => vi.runAllTimersAsync());

        expect(generate).toHaveBeenLastCalledWith(
            expect.objectContaining({ extra: expect.objectContaining({ settlements: false, clouds: true }) }),
            expect.any(AbortSignal)
        );
    });
});
