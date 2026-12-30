// @vitest-environment happy-dom
import { cleanup } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { SpellFlowSteps } from '../SpellFlowSteps';
import { NS } from './fixtures';

import '@/lib/test/install-systems';
import { campaignRulesWrapper } from '@/components/spells/__tests__/campaign-rules-wrapper';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';

enableRealIntl();

vi.mock('next/navigation', () => ({ useParams: () => ({ id: 'c1' }) }));

afterEach(cleanup);

it.each([
    ['Higher slot: +1d6', campaignRulesWrapper()],
    ['Higher level: +1d6', campaignRulesWrapper({ payment: 'mana' })],
])('says "%s" by what the campaign pays with', async (line, Rules) => {
    const { container } = await renderWithIntl(
        <Rules>
            <SpellFlowSteps
                steps={[{ kind: 'upcast', dice: '1d6', targets: null }]}
            />
        </Rules>,
        { locale: 'en', namespaces: NS }
    );

    expect(container).toHaveTextContent(line);
});
