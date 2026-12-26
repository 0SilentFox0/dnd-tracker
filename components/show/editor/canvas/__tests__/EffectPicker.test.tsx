// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { EffectPicker } from '../EffectPicker';

import { EFFECT_KINDS } from '@/lib/constants/media/show';
import type { LayerEditing } from '@/lib/hooks/show';
import { IntlWrapper } from '@/lib/i18n/test/intl-wrapper';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

enableRealIntl();

afterEach(cleanup);

const edit = (picker: object | null, addEffect = vi.fn()) =>
    ({ zones: { picker }, actions: { addEffect } }) as unknown as LayerEditing;

describe('EffectPicker', () => {
    it('renders nothing without a picker', () => {
        const { container } = render(<EffectPicker edit={edit(null)} />, {
            wrapper: IntlWrapper,
        });

        expect(container.firstChild).toBeNull();
    });

    it('renders 7 tiles with hotkeys 1-7 and adds the clicked effect', async () => {
        const addEffect = vi.fn();

        render(<EffectPicker edit={edit({ at: [0.3, 0.3] }, addEffect)} />, {
            wrapper: IntlWrapper,
        });

        const buttons = screen.getAllByRole('button');

        expect(buttons).toHaveLength(7);

        fireEvent.focus(buttons[2]);

        expect((await screen.findAllByText('3')).length).toBeGreaterThan(0);
        expect(document.querySelector('kbd')?.textContent).toBe('3');

        fireEvent.click(buttons[2]);

        expect(addEffect).toHaveBeenCalledWith(EFFECT_KINDS[2]);
    });
});
