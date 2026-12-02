// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SignInScreen, SignUpScreen } from '@/components/auth/AuthScreens';
import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';

enableRealIntl();

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
    useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/lib/supabase/client', () => ({
    createClient: () => ({
        auth: { getUser: async () => ({ data: { user: null } }) },
    }),
}));

afterEach(cleanup);

describe('SignInScreen in English', () => {
    it('renders the sign-in button and translated validation errors', async () => {
        await renderWithIntl(
            <ConfirmProvider>
                <SignInScreen />
            </ConfirmProvider>,
            { locale: 'en', namespaces: ['common', 'validation', 'auth'] }
        );

        expect(
            await screen.findByRole('button', { name: 'Sign in' })
        ).toBeTruthy();

        fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

        expect(await screen.findByText('Invalid email address')).toBeTruthy();
        expect(screen.getByText('This field is required')).toBeTruthy();
    });
});

describe('SignUpScreen consent line', () => {
    const consentLinks = async (locale: 'en' | 'uk') => {
        await renderWithIntl(
            <ConfirmProvider>
                <SignUpScreen />
            </ConfirmProvider>,
            { locale, namespaces: ['common', 'validation', 'auth'] }
        );

        await screen.findAllByRole('button');

        return screen
            .getAllByRole('link')
            .map((a) => a.getAttribute('href'));
    };

    it('links terms and privacy of the current locale', async () => {
        const hrefs = await consentLinks('en');

        expect(hrefs).toContain('/terms');
        expect(hrefs).toContain('/privacy');
    });

    it('uses the Ukrainian paths in the uk locale', async () => {
        const hrefs = await consentLinks('uk');

        expect(hrefs).toContain('/uk/terms');
        expect(hrefs).toContain('/uk/privacy');
    });
});
