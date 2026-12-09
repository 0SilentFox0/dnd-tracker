// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { SpellKnownBy } from '../SpellKnownBy';
import { NS } from './fixtures';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';

enableRealIntl();

afterEach(cleanup);

const href = (id: string) => `/campaigns/c1/dm/units/${id}`;

describe('SpellKnownBy', () => {
    it('renders nothing for an empty list', async () => {
        const { container } = await renderWithIntl(
            <SpellKnownBy units={[]} unitHref={href} />,
            { locale: 'en', namespaces: NS }
        );

        expect(container).toBeEmptyDOMElement();
    });

    it('links each unit', async () => {
        await renderWithIntl(
            <SpellKnownBy
                units={[
                    { id: 'u1', name: 'Mage', avatar: null },
                    { id: 'u2', name: 'Priest', avatar: null },
                ]}
                unitHref={href}
            />,
            { locale: 'en', namespaces: NS }
        );

        const links = screen.getAllByRole('link');

        expect(links.map((l) => l.getAttribute('href'))).toEqual([
            '/campaigns/c1/dm/units/u1',
            '/campaigns/c1/dm/units/u2',
        ]);
    });
});
