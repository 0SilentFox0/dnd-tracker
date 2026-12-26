// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LayerProps } from '../LayerProps';

import type { LayerEditing } from '@/lib/hooks/show';
import { IntlWrapper } from '@/lib/i18n/test/intl-wrapper';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import type { SlideLayer } from '@/types/media/show-layers';

enableRealIntl();

afterEach(cleanup);

const setup = (layer: SlideLayer) => {
    const update = vi.fn();

    render(
        <LayerProps
            layer={layer}
            edit={{ actions: { update } } as unknown as LayerEditing}
            media={{ lookup: vi.fn(), notify: vi.fn() }}
        />,
        { wrapper: IntlWrapper }
    );

    return update;
};

describe('LayerProps', () => {
    it('changes the effect intensity', () => {
        const update = setup({
            id: 'e',
            type: 'effect',
            start: 'auto',
            kind: 'rain',
            intensity: 2,
        });

        fireEvent.click(screen.getByRole('radio', { name: 'Велика' }));

        expect(update).toHaveBeenCalledWith('e', { intensity: 3 });
    });

    it('changes the reveal cover and shows the honesty hint', () => {
        const update = setup({
            id: 'r',
            type: 'reveal',
            start: 'auto',
            zone: { shape: 'rect', box: { x: 0, y: 0, w: 0.5, h: 0.5 } },
            cover: 'dark',
        });

        fireEvent.click(screen.getByRole('radio', { name: 'Туман' }));

        expect(update).toHaveBeenCalledWith('r', { cover: 'fog' });
        expect(screen.getByText(/Гравці все одно можуть знайти/)).toBeTruthy();
    });
});
