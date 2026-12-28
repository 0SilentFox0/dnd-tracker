// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { type JourneyActions, JourneyPlaces } from '../JourneyPlaces';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';
import type { WorldMapSummary, WorldMarker } from '@/types/campaign/world';

enableRealIntl();

const LONG = 'Зруйнований монастир Святої Елени на Північному перевалі';

const marker = (id: string, over: Partial<WorldMarker> = {}) =>
    ({ id, mapId: 'root', kind: 'point', name: id, ...over }) as WorldMarker;

const child = {
    id: 'm2',
    name: 'Стоунхелм, столиця Єдинорогів',
    parentMapId: 'root',
    imageUrl: '/child.jpg',
} as WorldMapSummary;

const actions = (over: Partial<JourneyActions> = {}): JourneyActions => ({
    pickMarker: vi.fn(),
    openMap: vi.fn(),
    ...over,
});

const show = (
    markers: WorldMarker[],
    given: JourneyActions,
    locale: 'uk' | 'en' = 'uk'
) =>
    renderWithIntl(
        <JourneyPlaces markers={markers} maps={[child]} actions={given} />,
        { locale, namespaces: ['common', 'world'] }
    );

const pictures = () =>
    [...document.querySelectorAll('.world-journey-thumb')].map((thumb) =>
        decodeURIComponent(thumb.querySelector('img')?.src ?? 'icon')
    );

afterEach(cleanup);

describe('JourneyPlaces', () => {
    it('takes the banner first, then the nested map, then the icon', async () => {
        await show(
            [
                marker('a', { bannerUrl: '/banner.jpg', childMapId: 'm2' }),
                marker('b', { childMapId: 'm2' }),
                marker('c', { icon: 'ruins' }),
            ],
            actions()
        );

        const [banner, nested, none] = pictures();

        expect(banner).toContain('/banner.jpg');
        expect(nested).toContain('/child.jpg');
        expect(none).toBe('icon');
        expect(
            document.querySelectorAll('.world-journey-thumb')[2].querySelector('svg')
        ).not.toBeNull();
    });

    it.each([
        ['uk', 'Додати картинку'],
        ['en', 'Add a picture'],
    ] as const)(
        'offers the DM a picture only for a row without one (%s)',
        async (locale, label) => {
            const addPicture = vi.fn();

            await show(
                [
                    marker('a', { bannerUrl: '/banner.jpg' }),
                    marker('b', { childMapId: 'm2' }),
                    marker('c', { name: LONG }),
                ],
                actions({ addPicture }),
                locale
            );

            const button = screen.getByRole('button', {
                name: `${label}: ${LONG}`,
            });

            expect(button).toHaveAttribute('title', label);
            expect(button).toHaveClass('world-journey-thumb');

            fireEvent.click(button);

            expect(addPicture).toHaveBeenCalledExactlyOnceWith('c');
        }
    );

    it('offers a player nothing to add', async () => {
        await show([marker('c')], actions());

        expect(screen.getAllByRole('button')).toHaveLength(1);
    });

    it('shows long names of places and maps without cutting them to one line', async () => {
        await show([marker('c', { name: LONG, childMapId: 'm2' })], actions());

        for (const text of [LONG, child.name])
            expect(screen.getByText(text).className).not.toMatch(
                /\btruncate\b/
            );
    });
});
