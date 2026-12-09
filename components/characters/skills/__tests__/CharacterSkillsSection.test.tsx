// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CharacterSkillsSection } from '../CharacterSkillsSection';

import type { CharacterFormBindings } from '@/lib/utils/characters/form/bindings';

afterEach(cleanup);

const setup = (classSaves: string[], saves: Record<string, boolean> = {}) => {
    const toggleSavingThrow = vi.fn();

    const skills = {
        data: { savingThrows: saves, skills: {} },
        handlers: { toggleSavingThrow, toggleSkill: vi.fn() },
        classSaves,
    } as unknown as CharacterFormBindings['skills'];

    render(<CharacterSkillsSection skills={skills} />);

    return toggleSavingThrow;
};

const box = (ability: string) =>
    screen
        .getByText(`gameTerms.abilities.${ability}.label`)
        .closest('label')!
        .querySelector('button')!;

describe('CharacterSkillsSection saves', () => {
    it('shows class saves checked, disabled and labelled', () => {
        setup(['strength']);

        expect(box('strength').getAttribute('aria-checked')).toBe('true');
        expect(box('strength').hasAttribute('disabled')).toBe(true);
        expect(
            screen.getByText('characters.form.sections.fromClass')
        ).toBeTruthy();
    });

    it('lets a manual save be toggled', () => {
        const toggle = setup(['strength'], { wisdom: true });

        expect(box('wisdom').getAttribute('aria-checked')).toBe('true');

        fireEvent.click(box('dexterity'));
        expect(toggle).toHaveBeenCalledWith('dexterity');
    });
});
