// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PreferencesClient } from '../page-client';

const set = vi.fn();

vi.mock('@/components/layout/theme/PaletteSwitcher', () => ({
    PaletteSwitcher: () => <div data-testid="palette" />,
}));
vi.mock('@/lib/hooks/common', () => ({
    useSetLocale: () => ({ locale: 'en', set: vi.fn() }),
    useTimeZoneSetting: () => ({
        timeZone: 'Asia/Tokyo',
        browserZone: 'Europe/Kyiv',
        set,
    }),
}));

afterEach(cleanup);

describe('PreferencesClient', () => {
    it('renders the preferences keys and the current zone', () => {
        render(<PreferencesClient />);

        expect(
            screen.getByText('auth.settings.preferences.title')
        ).toBeTruthy();
        expect(
            screen.getByText('auth.settings.preferences.timeZone')
        ).toBeTruthy();
        expect(
            screen
                .getAllByRole('combobox')
                .some((c) => c.textContent?.includes('Asia/Tokyo'))
        ).toBe(true);
    });

    it('does not repeat the zone search label as the placeholder', () => {
        render(<PreferencesClient />);

        const input = screen.getByLabelText('auth.settings.preferences.search');

        expect(input.getAttribute('placeholder')).toBe(
            'auth.settings.preferences.searchPlaceholder'
        );
    });
});
