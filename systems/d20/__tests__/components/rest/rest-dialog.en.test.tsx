// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/components/ui/__tests__/match-media';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

enableRealIntl();

import { RestDialog } from '@/components/characters/rest/RestDialog';
import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';
import { RestDialogNote } from '@/systems/d20/ui/rest/RestDialogNote';
import type { CharacterListItem } from '@/types/characters';

const h = vi.hoisted(() => ({ longRestHitDice: 'half' }));

vi.mock('@/lib/hooks/campaigns', async (orig) => ({
    ...(await orig<object>()),
    useCampaignRules: () => ({
        data: { outOfCombat: { longRestHitDice: h.longRestHitDice } },
    }),
}));
vi.mock('@/lib/hooks/characters', async (orig) => ({
    ...(await orig<object>()),
    useRest: () => ({ mutateOk: vi.fn(), isPending: false }),
}));

describe('RestDialog (en)', () => {
    afterEach(cleanup);

    const renderDialog = (longRestHitDice: 'half' | 'all') => {
        h.longRestHitDice = longRestHitDice;

        return renderWithIntl(
            <ConfirmProvider>
                <RestDialog
                    campaignId="c"
                    characters={[
                        { id: 'a', name: 'Lira' } as CharacterListItem,
                    ]}
                    kinds={['short', 'long']}
                    Note={RestDialogNote}
                    open
                    onOpenChange={() => {}}
                />
            </ConfirmProvider>,
            { locale: 'en', namespaces: ['common', 'validation', 'rest'] }
        );
    };

    it('renders in English without raw keys', async () => {
        await renderDialog('half');

        expect(screen.getByRole('button', { name: 'Start rest' })).toBeTruthy();
        expect(screen.getByRole('button', { name: 'Long' })).toBeTruthy();
        expect(document.body.textContent).not.toContain('rest.');
    });

    it.each([
        ['half', 'half of the hit dice'],
        ['all', 'all hit dice'],
    ] as const)(
        'the long rest text follows the rule: %s',
        async (rule, text) => {
            await renderDialog(rule);

            expect(document.body.textContent).toContain(`everything, ${text},`);
        }
    );
});
