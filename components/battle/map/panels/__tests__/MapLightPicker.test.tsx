// @vitest-environment happy-dom
import { cleanup, fireEvent } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MapLightPicker } from '../MapLightPicker';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';

enableRealIntl();

afterEach(cleanup);

const INERT = { active: false, toggle: vi.fn(), close: vi.fn() };

describe('MapLightPicker', () => {
    it('shows three levels and chooses one', () => {
        const choose = vi.fn();

        const { getByRole } = render(
            <MapLightPicker
                tool={{
                    ...INERT,
                    current: 'bright',
                    gridOpacity: 0.3,
                    pending: false,
                    choose,
                    setGridOpacity: vi.fn(),
                }}
            />
        );

        expect(
            getByRole('button', { name: 'Світло' }).getAttribute('aria-pressed')
        ).toBe('true');
        fireEvent.click(getByRole('button', { name: 'Темрява' }));
        expect(choose).toHaveBeenCalledWith('darkness');
    });

    it('commits grid opacity on release, not while dragging', () => {
        const setGridOpacity = vi.fn();

        const { container } = render(
            <MapLightPicker
                tool={{
                    ...INERT,
                    current: 'bright',
                    gridOpacity: 0.3,
                    pending: false,
                    choose: vi.fn(),
                    setGridOpacity,
                }}
            />
        );

        const slider = container.querySelector('input[type="range"]') as Element;

        fireEvent.change(slider, { target: { value: '0.7' } });
        expect(setGridOpacity).not.toHaveBeenCalled();
        fireEvent.pointerUp(slider);
        expect(setGridOpacity).toHaveBeenCalledWith(0.7);
    });

    it('keeps the committed value until the server answers', () => {
        const base = {
            ...INERT,
            current: 'bright' as const,
            choose: vi.fn(),
            setGridOpacity: vi.fn(),
        };

        const tool = (gridOpacity: number, pending: boolean) => (
            <MapLightPicker tool={{ ...base, gridOpacity, pending }} />
        );

        const { container, rerender, getByText } = render(tool(0.3, false));

        const slider = container.querySelector('input[type="range"]') as Element;

        fireEvent.change(slider, { target: { value: '0.7' } });
        fireEvent.pointerUp(slider);
        rerender(tool(0.3, true));

        expect(getByText(/70%/)).toBeTruthy();

        rerender(tool(0.7, false));

        expect(getByText(/70%/)).toBeTruthy();
    });

    it.each([
        ['bright', false],
        ['dim', true],
        ['darkness', true],
    ] as const)('hint for %s: %s', (current, shown) => {
        const { queryByText } = render(
            <MapLightPicker
                tool={{
                    ...INERT,
                    current,
                    gridOpacity: 0.3,
                    pending: false,
                    choose: vi.fn(),
                    setGridOpacity: vi.fn(),
                }}
            />
        );

        expect(
            !!queryByText(/Без світла чи темнозору/)
        ).toBe(shown);
    });
});
