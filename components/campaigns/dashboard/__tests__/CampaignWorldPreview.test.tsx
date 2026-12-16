// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { CampaignWorldPreview } from '@/components/campaigns/dashboard/CampaignWorldPreview';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';

afterEach(cleanup);

const map = { id: 'm1', name: 'Ashlands', imageUrl: '/w.webp' };

const render = (ui: React.ReactElement) =>
    renderWithIntl(ui, { namespaces: ['common', 'dashboard'] });

describe('CampaignWorldPreview', () => {
    it('links to the given href and shows the map in the clear', async () => {
        const { container } = await render(
            <CampaignWorldPreview href="/campaigns/c1/world" worldMap={map} />
        );

        expect(screen.getByRole('link').getAttribute('href')).toBe(
            '/campaigns/c1/world'
        );
        expect(container.querySelector('img')?.className).not.toContain(
            'blur'
        );
    });

    it('veils a fogged map for players', async () => {
        const { container } = await render(
            <CampaignWorldPreview
                href="/campaigns/c1/world"
                worldMap={map}
                veiled
            />
        );

        expect(container.querySelector('img')?.className).toContain('blur');
    });
});
