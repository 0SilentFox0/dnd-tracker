// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { BackgroundBasicsTab } from '../BackgroundBasicsTab';

import {
    SkillsField,
    ToolsField,
} from '@/components/choices/editor/BackgroundFields';
import type { BackgroundFormData } from '@/types/backgrounds';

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
    it('renders a checkbox per skill and reflects the selection', () => {
        render(
            <SkillsField
                data={data({ skillProficiencies: ['arcana'] })}
                patch={vi.fn()}
            />
        );

        const arcana = screen
            .getByText('gameTerms.dndSkills.arcana')
            .querySelector('button');

        const history = screen
            .getByText('gameTerms.dndSkills.history')
            .querySelector('button');

        expect(arcana?.getAttribute('aria-checked')).toBe('true');
        expect(history?.getAttribute('aria-checked')).toBe('false');
    });

    it('adds an unchecked skill to the list on click', () => {
        const patch = vi.fn();

        render(
            <SkillsField
                data={data({ skillProficiencies: ['arcana'] })}
                patch={patch}
            />
        );

        fireEvent.click(
            screen
                .getByText('gameTerms.dndSkills.history')
                .querySelector('button')!
        );

        expect(patch).toHaveBeenCalledWith({
            skillProficiencies: ['arcana', 'history'],
        });
    });

    it('removes a checked skill on click', () => {
        const patch = vi.fn();

        render(
            <SkillsField
                data={data({ skillProficiencies: ['arcana', 'history'] })}
                patch={patch}
            />
        );

        fireEvent.click(
            screen
                .getByText('gameTerms.dndSkills.arcana')
                .querySelector('button')!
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
