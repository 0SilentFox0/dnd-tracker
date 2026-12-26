// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { RaceFormFields } from '@/components/races/RaceFormFields';
import type { SystemHeroUi } from '@/components/systems/types';
import { mockMatchMedia } from '@/components/ui/__tests__/match-media';
import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import type { RaceFormData } from '@/types/content/races';

const h = vi.hoisted(() => ({
    parts: undefined as SystemHeroUi['RaceFormTabs'],
}));

vi.mock('@/components/systems', () => ({
    systemUiOf: () => ({
        formParts: { raceAbilityModifiers: true },
        hero: h.parts && { RaceFormTabs: h.parts },
    }),
}));
vi.mock('@/lib/hooks/campaigns', async (orig) => ({
    ...(await orig<object>()),
    useCampaignSystemSelection: () => ({ key: 'base' }),
}));
vi.mock('@/components/abilities', () => ({ AbilityListEditor: () => null }));
vi.mock('@/components/races/RaceEditFormStatModifiers', () => ({
    RaceEditFormStatModifiers: () => null,
}));

const data: RaceFormData = {
    name: 'Elf',
    icon: '',
    availableSkills: [],
    disabledSkills: [],
    abilities: [],
};

const renderForm = (compact = false) => {
    const onValidity = vi.fn();

    render(
        <ConfirmProvider>
            <RaceFormFields
                campaignId="c1"
                form={{ data, set: vi.fn() }}
                compact={compact}
                onAbilitiesValidityChange={onValidity}
            />
        </ConfirmProvider>
    );

    return onValidity;
};

const choicesTab = () =>
    screen.queryByRole('tab', { name: /races\.form\.tabs\.choices/ });

describe('hero parts of the race form', () => {
    beforeEach(() => mockMatchMedia(false));
    afterEach(cleanup);

    it('a system without them has no choices tab and no extra stats section', () => {
        h.parts = undefined;
        renderForm();

        expect(choicesTab()).toBeNull();
        expect(screen.queryByText('races.form.slotsTitle')).toBeNull();
        expect(screen.getByText('races.form.statModifiersTitle')).toBeTruthy();
    });

    it('renders both parts and counts the errors of the choices', () => {
        h.parts = {
            Stats: ({ form }) => <p>stats:{form.data.name}</p>,
            Choices: ({ onValidityChange }) => (
                <button type="button" onClick={() => onValidityChange(false, 2)}>
                    choices
                </button>
            ),
        };

        const onValidity = renderForm();

        expect(screen.getByText('stats:Elf')).toBeTruthy();
        expect(choicesTab()).toBeTruthy();
        fireEvent.click(screen.getByText('choices'));
        expect(onValidity).toHaveBeenCalledWith(false, 2);
    });

    it('the short create form keeps the stats part only', () => {
        h.parts = {
            Stats: () => <p>stats</p>,
            Choices: () => <p>choices</p>,
        };
        renderForm(true);

        expect(screen.getByText('stats')).toBeTruthy();
        expect(choicesTab()).toBeNull();
    });
});
