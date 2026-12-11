// @vitest-environment happy-dom
import { cleanup, fireEvent } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MapLightPicker } from '../MapLightPicker';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';

enableRealIntl();

afterEach(cleanup);

describe('MapLightPicker', () => {
    it('shows three levels and chooses one', () => {
        const choose = vi.fn();

        const { getByRole } = render(
            <MapLightPicker
                tool={{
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
});
