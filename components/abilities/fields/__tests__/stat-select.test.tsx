// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { AbilityEditorProvider } from '@/components/abilities/editor/editor-context';
import { StatSelect } from '@/components/abilities/fields/StatSelect';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';

vi.mock('@/lib/hooks/campaigns', () => ({
    useCampaignRules: () => ({ data: { system: { key: 'wfrp' } } }),
}));
vi.mock('@/components/ui/select-field', async () => ({
    SelectField: (await import('@/components/ui/__tests__/select-field-mock'))
        .SelectField,
}));

afterEach(cleanup);

const offered = async (value?: string) => {
    await renderWithIntl(
        <AbilityEditorProvider value={{ campaignId: 'c', errorsByPath: {} }}>
            <StatSelect
                id="stat"
                value={value}
                onChange={vi.fn()}
                meta={{
                    name: 'stat',
                    input: 'select',
                    label: 'Stat',
                    options: ['armor', 'strength', 'wisdom', 'wfrpS'].map(
                        (v) => ({ value: v, label: v })
                    ),
                }}
            />
        </AbilityEditorProvider>,
        { locale: 'uk', namespaces: ['common', 'abilityEditor'] }
    );

    return screen
        .getAllByRole('option')
        .map((o) => (o as HTMLOptionElement).value)
        .filter(Boolean);
};

describe('StatSelect', () => {
    it('leaves out the stats the system of the campaign has no use for', async () => {
        expect(await offered('armor')).toEqual(['armor', 'wfrpS']);
    });

    it('keeps the stat an old ability already holds', async () => {
        expect(await offered('strength')).toEqual([
            'armor',
            'strength',
            'wfrpS',
        ]);
    });
});
