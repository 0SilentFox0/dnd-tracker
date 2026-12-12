// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { LookLayer } from '../LookLayer';

import { LOOK_LIGHT_PRESETS } from '@/lib/constants/battle';
import type { LookEditing } from '@/lib/hooks/battle';
import { IntlWrapper } from '@/lib/i18n/test/intl-wrapper';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { cellCenter } from '@/lib/utils/battle/grid';

enableRealIntl();

afterEach(cleanup);

const lamp = { x: 2, y: 3, ...LOOK_LIGHT_PRESETS.torch };

const editing = (over: Partial<LookEditing> = {}): LookEditing => ({
    lights: [lamp],
    picked: null,
    pending: new Map(),
    stroke: null,
    ...over,
});

const mount = (grid: 'square' | 'hex', e: LookEditing) =>
    render(
        <IntlWrapper>
            <svg>
                <LookLayer grid={grid} editing={e} rotated={false} />
            </svg>
        </IntlWrapper>
    );

describe('LookLayer', () => {
    it('positions a hex lamp at the hex cell centre', () => {
        const { container } = mount('hex', editing());

        const { x, y } = cellCenter(lamp, 'hex');

        const circle = container.querySelector('[data-look-lamp="2:3"] circle')!;

        expect(Number(circle.getAttribute('cx'))).toBeCloseTo(x);
        expect(Number(circle.getAttribute('cy'))).toBeCloseTo(y);
    });

    it('draws the picked corner and pending cells without capturing pointers', () => {
        const { container } = mount(
            'square',
            editing({
                picked: { x: 1, y: 1 },
                pending: new Map([['4:4', { x: 4, y: 4 }]]),
            })
        );

        expect(container.querySelector('[data-look-picked]')).not.toBeNull();
        expect(container.querySelector('[data-look-pending="4:4"]')).not.toBeNull();
        expect(
            container.querySelector('[data-look-layer]')!.getAttribute('pointer-events')
        ).toBe('none');
    });
});
