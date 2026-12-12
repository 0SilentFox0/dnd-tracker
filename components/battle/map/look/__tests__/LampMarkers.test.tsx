// @vitest-environment happy-dom

import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LampMarkers } from '../LampMarkers';

import { LOOK_LIGHT_PRESETS } from '@/lib/constants/battle';
import { IntlWrapper } from '@/lib/i18n/test/intl-wrapper';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { cellCenter } from '@/lib/utils/battle/grid';

enableRealIntl();

afterEach(cleanup);

const lamp = { x: 2, y: 3, ...LOOK_LIGHT_PRESETS.lantern };

const mount = (props: Partial<Parameters<typeof LampMarkers>[0]> = {}) =>
    render(
        <IntlWrapper>
            <svg>
                <LampMarkers lights={[lamp]} rotated={false} {...props} />
            </svg>
        </IntlWrapper>
    );

describe('LampMarkers', () => {
    it('with onPick: marker is a button and a click reports that cell', () => {
        const onPick = vi.fn();

        const { getByRole } = mount({ onPick });

        fireEvent.click(getByRole('button', { name: 'Ліхтар' }));

        expect(onPick).toHaveBeenCalledWith({ x: 2, y: 3 });
    });

    it('without onPick: marker is shown but does not capture pointers', () => {
        const { container, queryByRole } = mount();

        expect(container.querySelector('[data-look-lamp="2:3"]')).not.toBeNull();
        expect(
            container
                .querySelector('[data-look-lamps]')!
                .getAttribute('pointer-events')
        ).toBe('none');
        expect(queryByRole('button')).toBeNull();
    });

    it('renders nothing without lamps', () => {
        expect(
            mount({ lights: [] }).container.querySelector('[data-look-lamps]')
        ).toBeNull();
    });

    it('hex grid: marker is centred on the hex cell', () => {
        const { container } = mount({ grid: 'hex' });

        const { x, y } = cellCenter(lamp, 'hex');

        const circle = container.querySelector('[data-look-lamp="2:3"] circle')!;

        expect(Number(circle.getAttribute('cx'))).toBeCloseTo(x);
        expect(Number(circle.getAttribute('cy'))).toBeCloseTo(y);
    });
});
