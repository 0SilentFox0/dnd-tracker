// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { AdminActionFeed } from '../AdminActionFeed';

import type { Locale } from '@/lib/i18n/config';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';

enableRealIntl();

const feed = (meta: unknown, locale: Locale = 'en') =>
    renderWithIntl(
        <AdminActionFeed
            actions={[
                {
                    at: '2026-12-23T10:00:00.000Z',
                    action: 'ban',
                    targetUserId: 'user-1234',
                    meta,
                } as never,
            ]}
        />,
        { locale, namespaces: ['admin'] }
    );

afterEach(cleanup);

describe('AdminActionFeed', () => {
    it.each([
        ['en', /API tokens were not revoked/],
        ['uk', /API-токени не відкликано/],
    ] as const)(
        'warns when a ban left the API tokens active (%s)',
        async (locale, text) => {
            await feed(
                { hours: 24, signedOut: true, tokensRevoked: false },
                locale
            );

            expect(screen.getByRole('note').textContent).toMatch(text);
        }
    );

    it.each([{ hours: 24, tokensRevoked: true }, { hours: 24 }, null])(
        'no warning for %o',
        async (meta) => {
            await feed(meta);

            expect(screen.getByText('Ban')).toBeTruthy();
            expect(screen.queryByRole('note')).toBeNull();
        }
    );
});
