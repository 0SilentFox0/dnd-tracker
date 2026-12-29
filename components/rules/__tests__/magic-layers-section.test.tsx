// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MagicLayersSection } from '../sections/MagicLayersSection';

import '@/lib/test/install-systems';
import type { RulesFormState } from '@/lib/hooks/campaigns';
import {
    MAGIC_LAYERS_DEFAULTS,
    MANA_PRICES,
} from '@/lib/utils/rules/magic-layers/defaults';
import { parseRules, type Ruleset } from '@/lib/utils/rules/schema';

vi.mock('@/lib/api/rules', () => ({
    getMagicFacts: async () => ({
        abilities: [{ name: 'Siphon', uses: ['slots'] }],
    }),
}));

const ns = 'rulesBuilder.magic';

const formOf = (patch: Partial<Ruleset['magicLayers']>) => {
    const data = {
        ...parseRules({ system: { key: 'dnd5e' } }),
        magicLayers: { ...MAGIC_LAYERS_DEFAULTS, ...patch },
    };

    return {
        campaignId: 'c',
        data,
        stored: data,
        set: vi.fn(),
    } as unknown as RulesFormState & { set: ReturnType<typeof vi.fn> };
};

const show = (form: RulesFormState) =>
    render(
        <QueryClientProvider client={new QueryClient()}>
            <MagicLayersSection form={form} />
        </QueryClientProvider>
    );

const card = (payment: string) =>
    screen.getByRole('radio', {
        name: new RegExp(`${ns}\\.pay\\.${payment}\\.label`),
    }) as HTMLInputElement;

afterEach(cleanup);

describe('MagicLayersSection', () => {
    it('choosing a card keeps the fields of the others', () => {
        const form = formOf({ prices: [9, 9, 9, 9, 9, 9, 9, 9, 9] });

        show(form);
        fireEvent.click(card('mana'));

        expect(form.set).toHaveBeenCalledWith('magicLayers', {
            ...form.data.magicLayers,
            payment: 'mana',
        });
    });

    it('choosing mana puts its prices in tens into the draft', () => {
        const form = formOf({});

        show(form);
        fireEvent.click(card('mana'));

        expect(form.set).toHaveBeenCalledWith('magicLayers', {
            ...form.data.magicLayers,
            payment: 'mana',
            prices: [...MANA_PRICES],
        });
    });

    it('renaming mana leaves the old prices alone', () => {
        const form = formOf({ payment: 'mana' });

        show(form);
        fireEvent.change(screen.getByLabelText(`${ns}.manaName`), {
            target: { value: 'Essence' },
        });

        expect(form.set).toHaveBeenCalledWith('magicLayers', {
            ...form.data.magicLayers,
            mana: { ...form.data.magicLayers.mana, name: 'Essence' },
        });
    });

    it('warns and still lets the change through', async () => {
        const form = formOf({ payment: 'health' });

        show(form);

        expect(
            await screen.findByText(/conflicts\.noCounterpart .*Siphon/)
        ).toBeTruthy();

        fireEvent.click(card('none'));

        expect(form.set).toHaveBeenCalled();
    });

    it('a stored scale payment has a card of its own', () => {
        show(formOf({ payment: 'scale' }));

        expect(card('mana').checked).toBe(false);
        expect(card('scale').checked).toBe(true);
    });

    it('a base with weights offers two cards and a rate instead of tables', async () => {
        const form = formOf({ payment: 'mana', shortfall: 'health' });

        form.data = {
            ...form.data,
            system: parseRules({ system: { key: 'wfrp' } }).system,
        };

        show(form);

        expect(screen.getAllByRole('radio', { name: /\.pay\./ })).toHaveLength(
            2
        );
        expect(await screen.findByText(/rulesWeight\.testSet/)).toBeTruthy();
        expect(screen.getByText(/4 → 4 · 6 → 6 · 12 → 12/)).toBeTruthy();
        expect(screen.queryAllByLabelText(/priceLevel/)).toEqual([]);
        expect(screen.queryByText(`${ns}.rollEnabled`)).toBeNull();
    });
});