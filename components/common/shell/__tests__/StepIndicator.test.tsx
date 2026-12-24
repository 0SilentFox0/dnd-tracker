// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { StepIndicator } from '../StepIndicator';

afterEach(cleanup);

describe('StepIndicator', () => {
    it('makes reachable steps selectable and marks the rest aria-disabled', () => {
        const onSelect = vi.fn();

        render(
            <StepIndicator
                label="l"
                steps={[
                    { id: 'one', label: 'One', done: true },
                    { id: 'two', label: 'Two' },
                    { id: 'three', label: 'Three', locked: true },
                ]}
                current="two"
                onSelect={onSelect}
            />
        );

        fireEvent.click(screen.getByRole('button', { name: /One/ }));
        expect(onSelect).toHaveBeenCalledWith('one');
        expect(screen.getAllByRole('button')).toHaveLength(2);
        expect(
            screen.getByText('Three').closest('[aria-disabled="true"]')
        ).not.toBeNull();
    });

    it('tells done, current and later steps apart', () => {
        render(
            <StepIndicator
                label="l"
                steps={[
                    { id: 'one', label: 'One', done: true, detail: 'a.json' },
                    { id: 'two', label: 'Two', done: true },
                    { id: 'three', label: 'Three' },
                ]}
                current="two"
            />
        );

        expect(
            screen
                .getAllByRole('listitem')
                .map((li) => li.getAttribute('data-state'))
        ).toEqual(['done', 'current', 'todo']);
        expect(screen.getByText('a.json')).toHaveAttribute(
            'data-slot',
            'step-detail'
        );
        expect(screen.queryByRole('button')).toBeNull();
    });
});

describe('StepIndicator of a quiz', () => {
    const show = (onSelect = vi.fn()) => {
        render(
            <StepIndicator
                variant="quiz"
                label="Steps"
                doneLabel="Done"
                steps={[
                    { id: 'basics', label: 'Basics', done: true },
                    { id: 'combat', label: 'Combat', done: false },
                ]}
                current="combat"
                onSelect={onSelect}
            />
        );

        return onSelect;
    };

    it('selects a step on click', () => {
        const onSelect = show();

        fireEvent.click(screen.getByRole('button', { name: /Basics/ }));
        expect(onSelect).toHaveBeenCalledWith('basics');
    });

    it('marks the current step', () => {
        show();

        expect(
            screen.getByRole('navigation', { name: 'Steps' })
        ).toHaveClass('quiz-stepper');
        expect(screen.getByRole('button', { name: /Combat/ })).toHaveAttribute(
            'aria-current',
            'step'
        );
        expect(
            screen.getByRole('button', { name: /Basics/ })
        ).not.toHaveAttribute('aria-current');
    });

    it('says done only on done steps', () => {
        show();

        expect(
            screen.getAllByTestId('quiz-step-done').map((n) => n.textContent)
        ).toEqual(['Done']);
    });
});
