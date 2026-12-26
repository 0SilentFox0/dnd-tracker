// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/utils/canvas/terrain/settlement/preview/preview-cpu', () => ({
    renderSettlementPreviewCpu: () => ({ width: 1, height: 1, data: new Uint8ClampedArray(4) }),
}));

import { GenerateLocationDialog } from '../GenerateLocationDialog';

import { DEFAULT_LOCATION_PARAMS } from '@/lib/utils/terrain/generate/settlement/params';

const DEFAULTS = { ...DEFAULT_LOCATION_PARAMS };

const scene = { size: { w: 1, h: 1 } };

describe('GenerateLocationDialog', () => {
    const generate = vi.fn(() => ({ scene, masks: { w: 1, h: 1, data: [] } }) as never);

    let seeds: number[];

    const dialog = (onAccept = vi.fn()) => ({
        open: true,
        onOpenChange: vi.fn(),
        onStop: vi.fn(),
        onAccept,
        generate,
        initialSeed: () => seeds.shift() ?? 99,
    });

    afterEach(cleanup);

    beforeEach(() => {
        vi.clearAllMocks();
        vi.useFakeTimers();
        seeds = [11, 22, 33];
    });

    it('previews with the default settlement kind at the preview edge', async () => {
        render(<GenerateLocationDialog dialog={dialog()} size={{ w: 1600, h: 1000 }} />);

        await act(() => vi.runAllTimersAsync());

        expect(generate).toHaveBeenLastCalledWith(
            {
                seed: 11,
                style: 'color',
                size: { w: 1024, h: 640 },
                extra: DEFAULTS,
            },
            expect.any(AbortSignal)
        );
    });

    it('does not regenerate when the host re-renders with an equal size', async () => {
        const d = dialog();

        const { rerender } = render(<GenerateLocationDialog dialog={d} size={{ w: 800, h: 600 }} />);

        await act(() => vi.runAllTimersAsync());
        rerender(<GenerateLocationDialog dialog={d} size={{ w: 800, h: 600 }} busy />);
        await act(() => vi.runAllTimersAsync());

        expect(generate).toHaveBeenCalledTimes(1);
    });

    it('"another variant" picks a new seed and regenerates', async () => {
        render(<GenerateLocationDialog dialog={dialog()} size={{ w: 800, h: 600 }} />);

        await act(() => vi.runAllTimersAsync());
        fireEvent.click(screen.getByRole('button', { name: /another/ }));
        await act(() => vi.runAllTimersAsync());

        expect(generate).toHaveBeenLastCalledWith(expect.objectContaining({ seed: 22 }), expect.any(AbortSignal));
    });

    it('passes a switched-off option to the generator', async () => {
        const onAccept = vi.fn();

        render(<GenerateLocationDialog dialog={dialog(onAccept)} size={{ w: 800, h: 600 }} />);
        await act(() => vi.runAllTimersAsync());
        fireEvent.click(screen.getByRole('switch', { name: /river/i }));
        await act(() => vi.runAllTimersAsync());

        expect(generate).toHaveBeenLastCalledWith(expect.objectContaining({ extra: { ...DEFAULTS, river: false } }), expect.any(AbortSignal));
    });

    it('accepts with the seed, style and kind', async () => {
        const onAccept = vi.fn();

        render(<GenerateLocationDialog dialog={dialog(onAccept)} size={{ w: 800, h: 600 }} />);
        await act(() => vi.runAllTimersAsync());

        const form = document.getElementById('generate-location-form');

        if (!form) throw new Error('no form');

        fireEvent.submit(form);

        expect(onAccept).toHaveBeenCalledWith({ seed: 11, style: 'color', extra: DEFAULTS });
    });
});
