// @vitest-environment happy-dom
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DarknessLayer, LightningFlash, StaticTone, StrikeFlash } from '../CssAtmosphere';
import { CSS_OPACITY, type EffectLayer } from '../effect-map';

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

const layer = (over: Partial<EffectLayer>): EffectLayer => ({
    id: 'e',
    type: 'effect',
    start: 'auto',
    kind: 'darkness',
    intensity: 1,
    ...over,
});

describe('DarknessLayer', () => {
    it('opacity follows intensity, clip-path only with a zone', () => {
        const { container, rerender } = render(
            <DarknessLayer layer={layer({ intensity: 3 })} />
        );

        const el = container.firstElementChild as HTMLElement;

        expect(el.style.opacity).toBe(String(CSS_OPACITY[3]));
        expect(el.style.clipPath).toBe('');
        rerender(
            <DarknessLayer
                layer={layer({
                    zone: { shape: 'ellipse', box: { x: 0, y: 0, w: 1, h: 1 } },
                })}
            />
        );
        expect((container.firstElementChild as HTMLElement).style.clipPath).toContain(
            'ellipse('
        );
    });
});

describe('StaticTone', () => {
    it('renders only for fog and smoke', () => {
        const fog = render(<StaticTone layer={layer({ kind: 'fog' })} />);

        expect(fog.container.querySelector('.show-fx-tone--fog')).not.toBeNull();

        const rain = render(<StaticTone layer={layer({ kind: 'rain' })} />);

        expect(rain.container.innerHTML).toBe('');
    });
});

describe('LightningFlash', () => {
    it('renders nothing until the first scheduled flash', () => {
        vi.useFakeTimers();

        const { container } = render(<LightningFlash intensity={2} />);

        expect(container.innerHTML).toBe('');
        act(() => {
            vi.advanceTimersByTime(16000);
        });
        expect(container.querySelector('.motion-lightning')).not.toBeNull();
    });
});

describe('StrikeFlash', () => {
    it('renders one flash with the intensity peak', () => {
        const { container } = render(<StrikeFlash intensity={3} />);

        const el = container.firstElementChild as HTMLElement;

        expect(el.className).toContain('show-fx-flash');
        expect(el.style.getPropertyValue('--flash-peak')).toBe(
            String(CSS_OPACITY[3])
        );
    });
});
