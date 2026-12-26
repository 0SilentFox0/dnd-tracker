// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { BackgroundBasicsTab } from '../BackgroundBasicsTab';

import type { BackgroundFormData } from '@/systems/d20/types/backgrounds';
import {
    SkillsField,
    ToolsField,
} from '@/systems/d20/ui/hero/choices/editor/BackgroundFields';

vi.mock('@/components/common/fields/ImageUpload', () => ({
    ImageUpload: ({
        value,
        onChange,
        fallbackText,
    }: {
        value: string;
        onChange: (v: string) => void;
        fallbackText: string;
    }) => (
        <button
            type="button"
            data-testid="icon"
            data-value={value}
            data-fallback={fallbackText}
            onClick={() => onChange('')}
        />
    ),
}));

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

const data = (over: Partial<BackgroundFormData> = {}): BackgroundFormData => ({
    name: 'Sage',
    icon: null,
    description: null,
    choices: [],
    skillProficiencies: [],
    toolProficiencies: [],
    originFeatId: null,
    equipmentText: null,
    ...over,
});

afterEach(cleanup);

describe('SkillsField', () => {
    const open = () =>
        fireEvent.click(screen.getByText('backgrounds.form.skillsAdd'));

    it('shows the placeholder when nothing is selected', () => {
        render(<SkillsField data={data()} patch={vi.fn()} />);

        expect(
            screen.getByText('backgrounds.form.skillsEmpty')
        ).toBeTruthy();
    });

    it('renders chips for the selected skills only', () => {
        render(
            <SkillsField
                data={data({ skillProficiencies: ['arcana', 'history'] })}
                patch={vi.fn()}
            />
        );

        expect(screen.getByText('gameTerms.dndSkills.arcana')).toBeTruthy();
        expect(screen.getByText('gameTerms.dndSkills.history')).toBeTruthy();
        expect(screen.queryByText('gameTerms.dndSkills.stealth')).toBeNull();
    });

    it('lists skills grouped by ability in the popover and reflects the selection', () => {
        render(
            <SkillsField
                data={data({ skillProficiencies: ['arcana'] })}
                patch={vi.fn()}
            />
        );

        open();

        expect(
            screen.getByText('gameTerms.abilities.strength.short')
        ).toBeTruthy();
        expect(
            screen
                .getAllByText('gameTerms.dndSkills.arcana')
                .some(
                    (el) =>
                        el.closest('button')?.getAttribute('aria-pressed') ===
                        'true'
                )
        ).toBe(true);
        expect(
            screen
                .getByText('gameTerms.dndSkills.history')
                .closest('button')
                ?.getAttribute('aria-pressed')
        ).toBe('false');
    });

    it('adds a skill picked in the popover', () => {
        const patch = vi.fn();

        render(
            <SkillsField
                data={data({ skillProficiencies: ['arcana'] })}
                patch={patch}
            />
        );

        open();
        fireEvent.click(screen.getByText('gameTerms.dndSkills.history'));

        expect(patch).toHaveBeenCalledWith({
            skillProficiencies: ['arcana', 'history'],
        });
    });

    it('removes a selected skill from the popover', () => {
        const patch = vi.fn();

        render(
            <SkillsField
                data={data({ skillProficiencies: ['arcana', 'history'] })}
                patch={patch}
            />
        );

        open();

        const [inPopover] = screen.getAllByRole('button', {
            pressed: true,
            name: 'gameTerms.dndSkills.arcana',
        });

        fireEvent.click(inPopover);

        expect(patch).toHaveBeenCalledWith({ skillProficiencies: ['history'] });
    });

    it('removes a skill via the chip cross', () => {
        const patch = vi.fn();

        render(
            <SkillsField
                data={data({ skillProficiencies: ['arcana', 'history'] })}
                patch={patch}
            />
        );

        fireEvent.click(
            screen.getAllByRole('button', {
                name: /backgrounds\.form\.skillsRemove/,
            })[0]
        );

        expect(patch).toHaveBeenCalledWith({ skillProficiencies: ['history'] });
    });
});

describe('ToolsField', () => {
    it('shows tools one per line', () => {
        render(
            <ToolsField
                data={data({ toolProficiencies: ['Lute', 'Dice'] })}
                patch={vi.fn()}
            />
        );

        expect(
            (
                screen.getByLabelText(
                    'backgrounds.form.tools'
                ) as HTMLTextAreaElement
            ).value
        ).toBe('Lute\nDice');
    });

    it('splits typed text on newlines without trimming while editing', () => {
        const patch = vi.fn();

        render(<ToolsField data={data()} patch={patch} />);

        fireEvent.change(screen.getByLabelText('backgrounds.form.tools'), {
            target: { value: ' Lute \n\nDice' },
        });

        expect(patch).toHaveBeenCalledWith({
            toolProficiencies: [' Lute ', '', 'Dice'],
        });
    });

    it('trims and drops blank entries on blur', () => {
        const patch = vi.fn();

        render(
            <ToolsField
                data={data({ toolProficiencies: [' Lute ', '', 'Dice'] })}
                patch={patch}
            />
        );

        fireEvent.blur(screen.getByLabelText('backgrounds.form.tools'));

        expect(patch).toHaveBeenCalledWith({
            toolProficiencies: ['Lute', 'Dice'],
        });
    });
});

describe('BackgroundBasicsTab', () => {
    const origins = [{ value: 'f1', label: 'Alert' }];

    it('patches the name', () => {
        const patch = vi.fn();

        render(
            <BackgroundBasicsTab
                data={data()}
                patch={patch}
                originOptions={origins}
            />
        );

        fireEvent.change(screen.getByLabelText('backgrounds.form.name'), {
            target: { value: 'Soldier' },
        });

        expect(patch).toHaveBeenCalledWith({ name: 'Soldier' });
    });

    it('turns an emptied description and equipment into null', () => {
        const patch = vi.fn();

        render(
            <BackgroundBasicsTab
                data={data({ description: 'x', equipmentText: 'y' })}
                patch={patch}
                originOptions={origins}
            />
        );

        fireEvent.change(
            screen.getByLabelText('backgrounds.form.description'),
            { target: { value: '' } }
        );
        fireEvent.change(screen.getByLabelText('backgrounds.form.equipment'), {
            target: { value: '' },
        });

        expect(patch).toHaveBeenNthCalledWith(1, { description: null });
        expect(patch).toHaveBeenNthCalledWith(2, { equipmentText: null });
    });

    it('stores the chosen origin feat and clears it back to null', () => {
        const patch = vi.fn();

        render(
            <BackgroundBasicsTab
                data={data({ originFeatId: 'f1' })}
                patch={patch}
                originOptions={origins}
            />
        );

        const select = screen.getByLabelText('backgrounds.form.origin');

        expect((select as HTMLSelectElement).value).toBe('f1');

        fireEvent.change(select, { target: { value: '' } });

        expect(patch).toHaveBeenCalledWith({ originFeatId: null });
    });

    it('passes the name as icon fallback and maps an empty icon to null', () => {
        const patch = vi.fn();

        render(
            <BackgroundBasicsTab
                data={data({ icon: 'a.png' })}
                patch={patch}
                originOptions={origins}
            />
        );

        const icon = screen.getByTestId('icon');

        expect(icon.dataset.value).toBe('a.png');
        expect(icon.dataset.fallback).toBe('Sage');

        fireEvent.click(icon);

        expect(patch).toHaveBeenCalledWith({ icon: null });
    });
});
