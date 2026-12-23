// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { QuizStepper } from '@/components/quiz/QuizStepper';

afterEach(cleanup);

const steps = [
    { id: 'basics', label: 'Basics', done: true },
    { id: 'combat', label: 'Combat', done: false },
];

describe('QuizStepper', () => {
    it('selects a step on click', () => {
        const onSelect = vi.fn();

        render(
            <QuizStepper steps={steps} currentId="combat" onSelect={onSelect} />
        );
        fireEvent.click(screen.getByRole('button', { name: /Basics/ }));
        expect(onSelect).toHaveBeenCalledWith('basics');
    });

    it('marks the current step', () => {
        render(
            <QuizStepper steps={steps} currentId="combat" onSelect={vi.fn()} />
        );
        expect(screen.getByRole('button', { name: /Combat/ })).toHaveAttribute(
            'aria-current',
            'step'
        );
        expect(
            screen.getByRole('button', { name: /Basics/ })
        ).not.toHaveAttribute('aria-current');
    });

    it('shows a check only on done steps', () => {
        render(
            <QuizStepper steps={steps} currentId="combat" onSelect={vi.fn()} />
        );
        expect(screen.getAllByTestId('quiz-step-done')).toHaveLength(1);
    });
});
