// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ScaleNamesProvider } from '../ScaleNamesProvider';

import { AbilityFlowList } from '@/components/abilities/flow/AbilityFlow';
import { useCampaignScales } from '@/lib/hooks/campaigns';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';
import { amountSegment } from '@/lib/utils/abilities/registry/labels';

vi.mock('@/lib/hooks/campaigns', () => ({ useCampaignScales: vi.fn() }));

enableRealIntl();

afterEach(cleanup);

const lines = (formula: string) => [
    { when: [], if: [], then: [[amountSegment({ formula })]], limits: [] },
];

describe('ScaleNamesProvider', () => {
    it('names the scales of the campaign in ready summaries', async () => {
        vi.mocked(useCampaignScales).mockImplementation((id) =>
            id === 'c1'
                ? ([{ id: 'courage', name: 'Відвага' }] as ReturnType<
                      typeof useCampaignScales
                  >)
                : []
        );

        await renderWithIntl(
            <ScaleNamesProvider campaignId="c1">
                <AbilityFlowList lines={lines('5*scale_courage')} />
            </ScaleNamesProvider>,
            { namespaces: ['abilities', 'abilityRegistry'] }
        );

        expect(await screen.findByText('(5*Відвага)')).toBeTruthy();
    });

    it('asks for no rules while nothing renders ability text', async () => {
        vi.mocked(useCampaignScales).mockClear().mockReturnValue([]);

        await renderWithIntl(
            <ScaleNamesProvider campaignId="c1">
                <p>x</p>
            </ScaleNamesProvider>,
            { namespaces: ['abilities'] }
        );

        expect(vi.mocked(useCampaignScales).mock.calls).toEqual([['']]);
    });
});
