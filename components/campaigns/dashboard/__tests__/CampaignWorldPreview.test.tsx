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

    it('veils a fogged map and shows the revealed land through a mask', async () => {
        const { container } = await render(
            <CampaignWorldPreview
                href="/campaigns/c1/world"
                worldMap={{
                    ...map,
                    fog: {
                        width: 1000,
                        height: 500,
                        radius: 0.04,
                        shapes: [{ t: 'p', x: 0.5, y: 0.5 }],
                    },
                }}
            />
        );

        const [veiled, revealed] = container.querySelectorAll('img');

        expect(veiled.className).toContain('blur');
        expect(revealed.className).toContain('world-preview-revealed');
        expect(revealed.parentElement?.getAttribute('style')).toContain('--reveal-mask');
    });

    it('fogged map with nothing revealed is fully veiled', async () => {
        const { container } = await render(
            <CampaignWorldPreview
                href="/campaigns/c1/world"
                worldMap={{
                    ...map,
                    fog: { width: 1000, height: 500, radius: 0.04, shapes: [] },
                }}
            />
        );

        expect(container.querySelectorAll('img')).toHaveLength(1);
    });
});
