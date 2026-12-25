// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';

const rules = vi.hoisted(() => ({
    system: undefined as { key: string; modules?: string[] } | undefined,
}));

vi.mock('@/lib/hooks/campaigns', async (orig) => ({
    ...(await orig<object>()),
    useCampaignRules: () => ({
        data: rules.system && { system: rules.system },
    }),
}));

import { AbilityEditorProvider } from '../editor/editor-context';
import { LimitsSection } from '../sections/LimitsSection';
import { PerformSection } from '../sections/PerformSection';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';
import type { Ability } from '@/lib/utils/abilities/schema';

enableRealIntl();

afterEach(cleanup);

const ability = (over: Partial<Ability> = {}): Ability => ({
    id: 'a',
    name: 'Blessing',
    trigger: { event: 'action' },
    effects: [{ kind: 'note', text: 'x' }],
    ...over,
});

const NOTE = 'These rules have no such limit';

async function show(
    system: { key: string; modules?: string[] },
    limits?: Ability['limits']
) {
    rules.system = system;

    const onChange = vi.fn();

    await renderWithIntl(
        <AbilityEditorProvider value={{ campaignId: 'c', errorsByPath: {} }}>
            <LimitsSection
                ability={ability({ limits })}
                path="0"
                state={{ open: true, onToggle: vi.fn(), summary: null }}
                onChange={onChange}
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
                'spellEditor',
            ],
        }
    );

    return onChange;
}

const shown = () => ({
    rest: !!screen.queryByText('Rest'),
    uses: !!screen.queryByText('Uses'),
    legendary: !!screen.queryByText('Legendary action (cost 1–3)'),
    lair: !!screen.queryByRole('checkbox', { name: 'Lair action' }),
});

describe('LimitsSection by composition', () => {
    it('wfrp offers neither rests nor legendary and lair actions', async () => {
        await show({ key: 'wfrp' });

        expect(shown()).toEqual({
            rest: false,
            uses: false,
            legendary: false,
            lair: false,
        });
        expect(screen.getByText('Uses per battle')).toBeInTheDocument();
    });

    it('dnd5e offers all of them, without a note', async () => {
        await show(
            { key: 'dnd5e' },
            { perRest: { rest: 'long', uses: 1 }, legendaryCost: 1 }
        );

        expect(shown()).toEqual({
            rest: true,
            uses: true,
            legendary: true,
            lair: true,
        });
        expect(screen.queryByText(NOTE)).toBeNull();
    });

    it('the bare base and dnd5e with the module off lose only the lair', async () => {
        for (const system of [{ key: 'd20' }, { key: 'dnd5e', modules: [] }]) {
            await show(system);

            expect(shown()).toEqual({
                rest: true,
                uses: true,
                legendary: true,
                lair: false,
            });
            cleanup();
        }
    });

    it('a stored rest limit stays in wfrp with a note and can be removed', async () => {
        const onChange = await show(
            { key: 'wfrp' },
            { perRest: { rest: 'long', uses: 1 } }
        );

        expect(shown()).toMatchObject({ rest: true, legendary: false });
        expect(screen.getByText(NOTE)).toBeInTheDocument();

        fireEvent.change(screen.getByLabelText('Uses'), {
            target: { value: '' },
        });
        expect(onChange.mock.lastCall?.[0]).not.toHaveProperty('limits');
    });

    it('a stored legendary cost stays in wfrp with a note and can be removed', async () => {
        const onChange = await show({ key: 'wfrp' }, { legendaryCost: 2 });

        expect(shown()).toMatchObject({ rest: false, legendary: true });
        expect(screen.getByText(NOTE)).toBeInTheDocument();

        fireEvent.change(screen.getByLabelText('Legendary action (cost 1–3)'), {
            target: { value: '' },
        });
        expect(onChange.mock.lastCall?.[0]).not.toHaveProperty('limits');
    });

    it('a stored lair flag stays with the module off and can be removed', async () => {
        const onChange = await show(
            { key: 'dnd5e', modules: [] },
            { lair: true }
        );

        expect(screen.getByText(NOTE)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('checkbox', { name: 'Lair action' }));
        expect(onChange.mock.lastCall?.[0]).not.toHaveProperty('limits');
    });

    it('what a removed legendary action performed stays on screen to be cleared', async () => {
        await renderWithIntl(
            <PerformSection
                ability={ability({ perform: { kind: 'attack', attack: 'Bite' } })}
                path="0"
                onChange={vi.fn()}
            />,
            { locale: 'en', namespaces: ['common', 'abilities'] }
        );

        expect(
            screen.getByRole('combobox', { name: 'Performs' })
        ).toBeInTheDocument();
    });
});
