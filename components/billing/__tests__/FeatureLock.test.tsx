// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { FeatureLock } from '../FeatureLock';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';

enableRealIntl();

afterEach(cleanup);

const render = (locked: boolean) =>
    renderWithIntl(
        <FeatureLock locked={locked}>
            <button type="button">control</button>
        </FeatureLock>,
        { locale: 'en', namespaces: ['common', 'validation', 'billing'] }
    );

describe('FeatureLock', () => {
    it('renders children untouched when unlocked', async () => {
        await render(false);

        expect(screen.queryByText('Hero')).toBeNull();
        expect(screen.getByText('control').closest('[inert]')).toBeNull();
    });

    it('inerts children and links to plans when locked', async () => {
        await render(true);

        expect(screen.getByText('Hero')).toBeTruthy();
        expect(screen.getByText('control').closest('[inert]')).not.toBeNull();
        expect(
            screen.getByRole('link', { name: 'See plans' }).getAttribute('href')
        ).toBe('/settings/subscription');
    });
});
