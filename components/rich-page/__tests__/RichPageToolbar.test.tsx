// @vitest-environment happy-dom
import { NextIntlClientProvider } from 'next-intl';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RichPageToolbar } from '../RichPageToolbar';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import richPage from '@/messages/uk/richPage.json';
import scenario from '@/messages/uk/scenario.json';

vi.mock('../table/TableInsertPicker', () => ({
    TableInsertPicker: () => null,
}));

enableRealIntl();

afterEach(cleanup);

const open = () =>
    render(
        <RichPageToolbar
            editor={null}
            image={{ busy: false, onInsert: vi.fn() }}
        />,
        {
            wrapper: ({ children }) => (
                <NextIntlClientProvider
                    locale="uk"
                    messages={{ richPage, scenario }}
                >
                    {children}
                </NextIntlClientProvider>
            ),
        }
    );

describe('RichPageToolbar', () => {
    it('sticks to the top of the scroll container on an opaque themed surface', () => {
        const { container } = open();

        const bar = container.querySelector(
            '[data-slot="page-editor-bar"]'
        ) as HTMLElement;

        expect(bar.className).toContain('sticky');
        // cancels the sheet body's p-4 so the bar meets the header row
        expect(bar.className).toContain('-top-4');
        expect(bar.className).toContain('bg-hud-panel');
        expect(bar.className).toContain('z-10');
        expect(bar.className).toContain('-mx-5');
        expect(bar.className).not.toMatch(/bg-hud-panel\/|rounded/);
    });

    it('starts with bold and italic and names the secret button in words', () => {
        open();

        const names = screen
            .getAllByRole('button')
            .map((b) => b.getAttribute('aria-label'));

        expect(names.slice(0, 2)).toEqual(['Жирний', 'Курсив']);
        expect(
            screen.getByRole('button', { name: 'Таємниця для ДМ' }).textContent
        ).toBe('Таємниця');
    });
});
