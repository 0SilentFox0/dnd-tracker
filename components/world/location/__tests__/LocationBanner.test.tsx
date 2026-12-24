// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LocationBanner } from '../LocationBanner';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';

enableRealIntl();

vi.mock('@/lib/hooks/world', () => ({
    useLocationImageUpload: () => ({ upload: vi.fn(), uploading: false }),
}));

const show = (
    props: { onBanner?: () => void; shownInJourney?: boolean },
    locale: 'uk' | 'en' = 'uk'
) =>
    renderWithIntl(
        <LocationBanner
            campaignId="c1"
            marker={{ name: 'Стоунхелм', icon: 'city' }}
            page={{ bannerUrl: null, kind: null }}
            {...props}
        />,
        { locale, namespaces: ['common', 'world', 'worldLocation'] }
    );

const HINT = { uk: /«Куди далі»/, en: /“Where next”/ };

afterEach(cleanup);

describe('LocationBanner', () => {
    it.each(['uk', 'en'] as const)(
        'tells the DM where else the banner is shown (%s)',
        async (locale) => {
            await show({ onBanner: vi.fn(), shownInJourney: true }, locale);

            expect(screen.getByText(HINT[locale])).toBeInTheDocument();
        }
    );

    it('says nothing to a player and nothing on the page of an enemy', async () => {
        await show({ shownInJourney: true });
        expect(screen.queryByText(HINT.uk)).toBeNull();

        cleanup();
        await show({ onBanner: vi.fn() });
        expect(screen.queryByText(HINT.uk)).toBeNull();
    });
});
