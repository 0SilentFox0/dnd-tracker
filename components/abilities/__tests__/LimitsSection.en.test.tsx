// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/hooks/campaigns', () => ({
    useCampaignRules: () => ({ data: undefined }),
}));

import { AbilityEditorProvider } from '../editor/editor-context';
import { LimitsSection } from '../sections/LimitsSection';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';

enableRealIntl();

afterEach(cleanup);

const ability = {
    id: 'a',
    name: 'Expend',
    trigger: { event: 'action' as const },
    effects: [{ kind: 'note' as const, text: 'x' }],
};

describe('LimitsSection (en)', () => {
    it('renders English labels without raw keys', async () => {
        const { container } = await renderWithIntl(
            <AbilityEditorProvider
                value={{ campaignId: 'c', errorsByPath: {}, itemCharges: true }}
            >
                <LimitsSection
                    ability={ability}
                    path="0"
                    state={{ open: true, onToggle: vi.fn(), summary: null }}
                    onChange={vi.fn()}
                />
            </AbilityEditorProvider>,
            {
                locale: 'en',
                namespaces: [
                    'common',
                    'validation',
                    'abilities',
                    'abilityRegistry',
                    'abilityEditor',
                ],
            }
        );

        expect(screen.getByText('Uses per battle')).toBeInTheDocument();
        expect(
            screen.getByRole('checkbox', { name: 'Spends item charges' })
        ).toBeInTheDocument();
        expect(container.textContent).not.toMatch(/abilities\./);
    });
});
