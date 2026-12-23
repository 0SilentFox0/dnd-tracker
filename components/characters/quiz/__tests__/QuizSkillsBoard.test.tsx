// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { QuizSkillsBoard } from '../QuizSkillsBoard';

import { skillCards } from '@/lib/utils/characters/skills/cards';

afterEach(cleanup);

const cards = skillCards({
    view: null,
    scores: {
        strength: 14,
        dexterity: 10,
        constitution: 10,
        intelligence: 10,
        wisdom: 10,
        charisma: 10,
    },
    saves: { fromClass: ['strength'] },
});

const actions = () => ({ cycleSkill: vi.fn(), toggleSave: vi.fn() });

const saveOf = (ability: string) =>
    screen.getByRole('button', {
        name: new RegExp(`saveLabel.*${ability}`),
    });

describe('QuizSkillsBoard', () => {
    it('lets the DM click a skill and a save', () => {
        const a = actions();

        render(<QuizSkillsBoard cards={cards} actions={a} />);

        const row = screen.getByRole('button', {
            name: /dndSkills\.athletics.*level\.0.*\+2/,
        });

        fireEvent.click(row);
        fireEvent.click(saveOf('dexterity'));

        expect(a.cycleSkill).toHaveBeenCalledWith('athletics');
        expect(a.toggleSave).toHaveBeenCalledWith('dexterity');
    });

    it('locks the class save', () => {
        const a = actions();

        render(<QuizSkillsBoard cards={cards} actions={a} />);

        const save = saveOf('strength');

        fireEvent.click(save);

        expect(save.getAttribute('aria-pressed')).toBe('true');
        expect((save as HTMLButtonElement).disabled).toBe(true);
        expect(a.toggleSave).not.toHaveBeenCalled();
    });

    it('has no buttons for a player and says when an ability has no skills', () => {
        render(<QuizSkillsBoard cards={cards} />);

        expect(screen.queryByRole('button')).toBeNull();
        expect(screen.getByText('characterQuiz.board.skills.none')).toBeTruthy();
    });

    it('lets a player pick only the class skills, up to the limit', () => {
        const toggle = vi.fn();

        const board = (picked: ('athletics' | 'arcana')[]) => (
            <QuizSkillsBoard
                cards={cards}
                pick={{
                    options: ['athletics', 'arcana', 'history'],
                    picked,
                    target: 2,
                    toggle,
                }}
            />
        );

        const button = (id: string) =>
            screen.queryByRole<HTMLButtonElement>('button', {
                name: new RegExp(`dndSkills\\.${id}`),
            });

        const { rerender } = render(board(['athletics']));

        expect(screen.getAllByRole('button')).toHaveLength(3);
        expect(button('stealth')).toBeNull();
        expect(button('athletics')?.getAttribute('aria-pressed')).toBe('true');

        fireEvent.click(button('arcana')!);
        expect(toggle).toHaveBeenCalledWith('arcana');

        rerender(board(['athletics', 'arcana']));
        expect(button('history')?.disabled).toBe(true);
        expect(button('arcana')?.disabled).toBe(false);
    });
});
