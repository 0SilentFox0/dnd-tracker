import type { ReactNode } from 'react';

import { HudButton } from '@/components/hud';

interface QuizStepperProps {
    steps: { id: string; label: string; done: boolean; icon?: ReactNode }[];
    currentId: string;
    onSelect(id: string): void;
    labels?: { nav: string; done: string };
}

export function QuizStepper({
    steps,
    currentId,
    onSelect,
    labels,
}: QuizStepperProps) {
    return (
        <nav className="quiz-stepper" aria-label={labels?.nav}>
            {steps.map((step, i) => (
                <HudButton
                    key={step.id}
                    className="quiz-step"
                    data-done={step.done}
                    aria-current={step.id === currentId ? 'step' : undefined}
                    onClick={() => onSelect(step.id)}
                >
                    <span className="quiz-step-dot">
                        {step.icon ?? i + 1}
                    </span>
                    <span className="quiz-step-label hud-sc">{step.label}</span>
                    {step.done && (
                        <span className="sr-only" data-testid="quiz-step-done">
                            {labels?.done}
                        </span>
                    )}
                </HudButton>
            ))}
        </nav>
    );
}
