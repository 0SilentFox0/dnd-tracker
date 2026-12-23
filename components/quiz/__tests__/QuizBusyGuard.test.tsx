// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { QuizBusyGuard } from '@/components/quiz/QuizBusyGuard';

afterEach(cleanup);

describe('QuizBusyGuard', () => {
    it('disables the fieldset and skips on overlay click while busy', () => {
        const onSkip = vi.fn();

        const { container } = render(
            <QuizBusyGuard busy onSkip={onSkip}>
                <input aria-label="field" />
            </QuizBusyGuard>
        );

        expect(container.querySelector('fieldset')).toBeDisabled();
        expect(container.querySelector('fieldset')).toHaveAttribute(
            'aria-busy',
            'true'
        );
        fireEvent.click(screen.getByTestId('quiz-busy-overlay'));
        expect(onSkip).toHaveBeenCalledTimes(1);
    });

    it('has no overlay and stays enabled when idle', () => {
        const { container } = render(
            <QuizBusyGuard busy={false} onSkip={vi.fn()}>
                <input aria-label="field" />
            </QuizBusyGuard>
        );

        expect(container.querySelector('fieldset')).not.toBeDisabled();
        expect(container.querySelector('fieldset')).not.toHaveAttribute(
            'aria-busy'
        );
        expect(screen.queryByTestId('quiz-busy-overlay')).toBeNull();
    });
});
