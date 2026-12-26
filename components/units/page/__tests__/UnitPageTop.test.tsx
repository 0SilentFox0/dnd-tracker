// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { UnitPageTop } from '../UnitPageTop';

import { ContentAccessProvider } from '@/lib/hooks/common';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';
import type { UnitPageModel } from '@/lib/utils/units/view/page-model';

enableRealIntl();

afterEach(cleanup);

const model = {
    card: { facts: { legendary: false, multiattack: 0 } },
    magic: null,
} as unknown as UnitPageModel;

const render = (canEdit: boolean) =>
    renderWithIntl(
        <ContentAccessProvider canEdit={canEdit}>
            <UnitPageTop
                model={model}
                hrefs={{ list: '/l', edit: '/l/u1/edit' }}
            />
        </ContentAccessProvider>,
        { locale: 'en', namespaces: ['units'] }
    );

describe('UnitPageTop', () => {
    it('shows the edit link to the DM', async () => {
        await render(true);

        expect(screen.getByRole('link', { name: 'Edit' })).toHaveAttribute(
            'href',
            '/l/u1/edit'
        );
    });

    it('hides the edit link from a player', async () => {
        await render(false);

        expect(screen.queryByRole('link', { name: 'Edit' })).toBeNull();
    });
});
