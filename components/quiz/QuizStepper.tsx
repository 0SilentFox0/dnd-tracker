import { Check } from 'lucide-react';

import { HudButton } from '@/components/hud';

interface QuizStepperProps {
    steps: { id: string; label: string; done: boolean }[];
    currentId: string;
    onSelect(id: string): void;
}

export function QuizStepper({ steps, currentId, onSelect }: QuizStepperProps) {
    return (
        <nav className="quiz-stepper">
            {steps.map((step, i) => (
                <HudButton
                    key={step.id}
                    className="quiz-step"
                    data-done={step.done}
                    aria-current={step.id === currentId ? 'step' : undefined}
                    onClick={() => onSelect(step.id)}
                >
                    <span className="quiz-step-dot">
                        {step.done ? (
                            <Check
                                className="size-5"
                                aria-hidden
                                data-testid="quiz-step-done"
                            />
                        ) : (
                            i + 1
                        )}
                    </span>
                    <span className="quiz-step-label hud-sc">{step.label}</span>
                </HudButton>
            ))}
        </nav>
    );
}
