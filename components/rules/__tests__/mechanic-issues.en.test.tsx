// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CustomMechanicsSection } from '../sections/CustomMechanicsSection';

import '@/lib/test/install-systems';
import '@/lib/zod/locale';
import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { CustomMechanic } from '@/lib/utils/rules/mechanics/custom-mechanics';

vi.mock('@/lib/hooks/campaigns/rules/useCampaignRules', () => ({
    useCampaignRules: () => ({ data: undefined }),
    useUpdateCampaignRules: () => ({}),
}));

enableRealIntl();

afterEach(cleanup);

const mechanic = (
    over: Partial<CustomMechanic>,
    ability: object = {}
): CustomMechanic => {
    const input: unknown = {
        id: 'courage',
        name: 'Courage',
        enabled: true,
        appliesTo: 'all',
        ...over,
        ability: {
            id: 'courage',
            name: over.name ?? 'Courage',
            trigger: { event: 'turnStart', whose: 'own' },
            effects: [
                {
                    kind: 'check',
                    dice: '1d20',
                    atLeast: 15,
                    success: [{ kind: 'extraTurn' }],
                },
            ],
            ...ability,
        },
    };

    return input as CustomMechanic;
};

const KEY = /\b[a-zA-Z]+(\.[a-zA-Z]+)+\b/;

async function issuesShownFor(m: CustomMechanic) {
    const form = {
        campaignId: 'c',
        data: { ...DEFAULT_RULES, customMechanics: { list: [m] } },
        set: () => {},
    };

    await renderWithIntl(
        <QueryClientProvider client={new QueryClient()}>
            <ConfirmProvider>
                <CustomMechanicsSection form={form as never} />
            </ConfirmProvider>
        </QueryClientProvider>,
        {
            locale: 'en',
            namespaces: [
                'common',
                'validation',
                'gameTerms',
                'rules',
                'abilities',
                'abilityEditor',
                'abilityRegistry',
                'abilityText',
                'battleTerms',
                'battleCommon',
                'spellEditor',
            ],
        }
    );

    const alert = await screen.findByRole('alert', {}, { timeout: 10000 });

    const mark = screen
        .getAllByRole('img')
        .find((el) => el.getAttribute('aria-label'));

    return {
        alert: alert.textContent ?? '',
        mark: mark?.getAttribute('aria-label') ?? '',
    };
}

describe('why a mechanic will not save, in words', () => {
    it.each([
        ['an empty name', mechanic({ name: '' })],
        [
            'a trigger a check cannot use',
            mechanic({}, { trigger: { event: 'reaction', on: 'hitAgainst' } }),
        ],
        ['a forbidden limit', mechanic({}, { limits: { chance: 30 } })],
    ])('%s', { timeout: 15000 }, async (_case, m) => {
        const { alert, mark } = await issuesShownFor(m);

        for (const text of [alert, mark]) {
            expect(text).not.toBe('');
            expect(text).not.toMatch(KEY);
        }

        const parts = alert.split('. ');

        expect(new Set(parts).size).toBe(parts.length);
    });
});
