// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    ProficiencyLists,
    SavingThrowsField,
    SkillChoicesFields,
} from '../ProficiencySections';
import { SpellcastingFields } from '../SpellcastingFields';

import type { ClassFormData } from '@/systems/d20/rules/classes/types';

vi.mock('@/components/ui/select-field', () => ({
    SelectField: ({
        id,
        value,
        onValueChange,
        options,
    }: {
        id: string;
        value: string;
        onValueChange: (v: string) => void;
        options: { value: string; label: string }[];
    }) => (
        <select
            id={id}
            value={value}
            onChange={(e) => onValueChange(e.target.value)}
        >
            <option value="">none</option>
            {options.map((o) => (
                <option key={o.value} value={o.value}>
                    {o.label}
                </option>
            ))}
        </select>
    ),
}));

vi.mock('@/systems/d20/ui/content/classes/SpellListHint', () => ({
    SpellListHint: ({
        tag,
        campaignId,
    }: {
        tag: string;
        campaignId: string;
    }) => <div data-testid="hint">{`${campaignId}:${tag}`}</div>,
}));

const cls = (over: Partial<ClassFormData> = {}) =>
    ({
        name: 'Wizard',
        savingThrows: [],
        proficiencies: { armor: [], weapons: [], tools: [] },
        skillChoices: { count: 2, from: [] },
        caster: 'none',
        spellcastingAbility: null,
        spellList: null,
        ...over,
    }) as unknown as ClassFormData;

afterEach(cleanup);

const checkboxOf = (label: string) =>
    screen.getByText(label).querySelector('button') as HTMLElement;

describe('SavingThrowsField', () => {
    it('toggles an ability on and off', () => {
        const patch = vi.fn();

        const { rerender } = render(
            <SavingThrowsField data={cls()} patch={patch} />
        );

        fireEvent.click(checkboxOf('gameTerms.abilities.intelligence.label'));

        expect(patch).toHaveBeenLastCalledWith({
            savingThrows: ['intelligence'],
        });

        rerender(
            <SavingThrowsField
                data={cls({ savingThrows: ['intelligence', 'wisdom'] })}
                patch={patch}
            />
        );

        expect(
            checkboxOf('gameTerms.abilities.intelligence.label').getAttribute(
                'aria-checked'
            )
        ).toBe('true');

        fireEvent.click(checkboxOf('gameTerms.abilities.intelligence.label'));

        expect(patch).toHaveBeenLastCalledWith({ savingThrows: ['wisdom'] });
    });
});

describe('ProficiencyLists', () => {
    it('toggles the half-proficiency flag', () => {
        const patch = vi.fn();

        render(<ProficiencyLists data={cls()} patch={patch} />);

        fireEvent.click(
            screen
                .getByText('classes.basics.halfProficiency')
                .closest('label')!
                .querySelector('button')!
        );

        expect(patch).toHaveBeenCalledWith({
            proficiencies: expect.objectContaining({ half: true }),
        });
    });

    it('parses a comma list into the matching proficiency only', () => {
        const patch = vi.fn();

        const data = cls({
            proficiencies: { armor: ['Light'], weapons: [], tools: [] },
        } as Partial<ClassFormData>);

        render(<ProficiencyLists data={data} patch={patch} />);

        fireEvent.change(screen.getByLabelText('classes.basics.weapons'), {
            target: { value: 'Dagger, Staff' },
        });

        expect(patch).toHaveBeenCalledWith({
            proficiencies: {
                armor: ['Light'],
                weapons: ['Dagger', 'Staff'],
                tools: [],
            },
        });
    });

    it('seeds each input from the current values', () => {
        render(
            <ProficiencyLists
                data={cls({
                    proficiencies: {
                        armor: ['Light', 'Medium'],
                        weapons: [],
                        tools: ['Lute'],
                    },
                } as Partial<ClassFormData>)}
                patch={vi.fn()}
            />
        );

        expect(
            (screen.getByLabelText('classes.basics.armor') as HTMLInputElement)
                .value
        ).toBe('Light, Medium');
        expect(
            (screen.getByLabelText('classes.basics.tools') as HTMLInputElement)
                .value
        ).toBe('Lute');
    });
});

describe('SkillChoicesFields', () => {
    it('clamps a negative or non-numeric count to zero', () => {
        const patch = vi.fn();

        render(<SkillChoicesFields data={cls()} patch={patch} />);

        const input = screen.getByLabelText('classes.basics.skillCount');

        fireEvent.change(input, { target: { value: '-3' } });
        fireEvent.change(input, { target: { value: '4' } });

        expect(patch).toHaveBeenNthCalledWith(1, {
            skillChoices: { count: 0, from: [] },
        });
        expect(patch).toHaveBeenNthCalledWith(2, {
            skillChoices: { count: 4, from: [] },
        });
    });

    it('toggles skills in the allowed list and keeps the count', () => {
        const patch = vi.fn();

        render(
            <SkillChoicesFields
                data={cls({ skillChoices: { count: 2, from: ['arcana'] } })}
                patch={patch}
            />
        );

        fireEvent.click(checkboxOf('gameTerms.dndSkills.history'));
        fireEvent.click(checkboxOf('gameTerms.dndSkills.arcana'));

        expect(patch).toHaveBeenNthCalledWith(1, {
            skillChoices: { count: 2, from: ['arcana', 'history'] },
        });
        expect(patch).toHaveBeenNthCalledWith(2, {
            skillChoices: { count: 2, from: [] },
        });
    });
});

describe('SpellcastingFields', () => {
    it('hides ability and spell list for non-casters', () => {
        render(<SpellcastingFields data={cls()} patch={vi.fn()} />);

        expect(screen.getByLabelText('classes.basics.caster')).toBeTruthy();
        expect(
            screen.queryByLabelText('classes.basics.spellAbility')
        ).toBeNull();
        expect(screen.queryByLabelText('classes.basics.spellList')).toBeNull();
    });

    it('patches the caster type', () => {
        const patch = vi.fn();

        render(<SpellcastingFields data={cls()} patch={patch} />);

        fireEvent.change(screen.getByLabelText('classes.basics.caster'), {
            target: { value: 'full' },
        });

        expect(patch).toHaveBeenCalledWith({ caster: 'full' });
    });

    it('shows caster-only fields and maps an empty ability to null', () => {
        const patch = vi.fn();

        render(
            <SpellcastingFields
                data={cls({
                    caster: 'full',
                    spellcastingAbility: 'intelligence',
                })}
                patch={patch}
            />
        );

        const ability = screen.getByLabelText('classes.basics.spellAbility');

        expect((ability as HTMLSelectElement).value).toBe('intelligence');

        fireEvent.change(ability, { target: { value: '' } });

        expect(patch).toHaveBeenCalledWith({ spellcastingAbility: null });
    });

    it('stores a blank spell list as null and uses the class name as placeholder', () => {
        const patch = vi.fn();

        render(
            <SpellcastingFields
                data={cls({ caster: 'full', spellList: 'Wizard' })}
                patch={patch}
            />
        );

        const input = screen.getByLabelText(
            'classes.basics.spellList'
        ) as HTMLInputElement;

        expect(input.placeholder).toBe('Wizard');

        fireEvent.change(input, { target: { value: '   ' } });
        fireEvent.change(input, { target: { value: 'Cleric' } });

        expect(patch).toHaveBeenNthCalledWith(1, { spellList: null });
        expect(patch).toHaveBeenNthCalledWith(2, { spellList: 'Cleric' });
    });

    it('shows the spell list hint only with a campaign and a list', () => {
        const { rerender } = render(
            <SpellcastingFields
                data={cls({ caster: 'full', spellList: 'Wizard' })}
                patch={vi.fn()}
            />
        );

        expect(screen.queryByTestId('hint')).toBeNull();

        rerender(
            <SpellcastingFields
                data={cls({ caster: 'full', spellList: 'Wizard' })}
                patch={vi.fn()}
                campaignId="c1"
            />
        );

        expect(screen.getByTestId('hint').textContent).toBe('c1:Wizard');

        rerender(
            <SpellcastingFields
                data={cls({ caster: 'full' })}
                patch={vi.fn()}
                campaignId="c1"
            />
        );

        expect(screen.queryByTestId('hint')).toBeNull();
    });
});
