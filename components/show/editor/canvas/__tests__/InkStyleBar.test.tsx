// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { InkStyleBar } from '../InkStyleBar';

import type { CanvasTools } from '@/lib/hooks/show';
import { IntlWrapper } from '@/lib/i18n/test/intl-wrapper';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

enableRealIntl();

afterEach(cleanup);

const setup = () => {
    const setStyle = vi.fn();

    render(
        <InkStyleBar
            tools={
                {
                    style: { color: 'gold', width: 'm' },
                    setStyle,
                } as unknown as CanvasTools
            }
        />,
        { wrapper: IntlWrapper }
    );

    return setStyle;
};

describe('InkStyleBar', () => {
    it.each([
        ['Золото', { color: 'gold' }],
        ['Жар', { color: 'ember' }],
        ['Слонова кістка', { color: 'ivory' }],
        ['Тінь', { color: 'shadow' }],
        ['Лазур', { color: 'azure' }],
        ['Тонка', { width: 's' }],
        ['Середня', { width: 'm' }],
        ['Товста', { width: 'l' }],
    ])('%s tile has an icon, a tooltip and sets the style', async (name, patch) => {
        const setStyle = setup();

        const button = screen.getByRole('button', { name });

        expect(button.querySelector('svg')).not.toBeNull();

        fireEvent.focus(button);
        expect((await screen.findAllByText(new RegExp(`${name} —`))).length).toBeGreaterThan(0);

        fireEvent.click(button);

        expect(setStyle).toHaveBeenCalledWith(patch);
    });

    it('a colour swatch svg is the first child of the tool cell', () => {
        setup();

        const svg = screen.getByRole('button', { name: 'Золото' }).firstElementChild;

        expect(svg?.tagName.toLowerCase()).toBe('svg');
        expect(svg?.getAttribute('class')).toContain('show-ink-scope');
    });

    it('marks the current colour and width active', () => {
        setup();

        expect(
            screen.getByRole('button', { name: 'Золото' }).getAttribute('aria-pressed')
        ).toBe('true');
        expect(
            screen.getByRole('button', { name: 'Тонка' }).getAttribute('aria-pressed')
        ).toBe('false');
    });
});
