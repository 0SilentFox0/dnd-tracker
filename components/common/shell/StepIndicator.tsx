import type { ReactNode } from 'react';
import { Check } from 'lucide-react';

import { HudButton } from '@/components/hud/HudButton';
import { cn } from '@/lib/utils';

export interface IndicatorStep {
    id: string;
    label: string;
    done?: boolean;
    /** Cannot be opened yet */
    locked?: boolean;
    icon?: ReactNode;
    detail?: string;
}

interface StepIndicatorProps {
    steps: readonly IndicatorStep[];
    /** None once every step is behind */
    current?: string;
    label: string;
    onSelect?: (id: string) => void;
    /** `quiz`: large dots across the page, styled by `quiz.css` */
    variant?: 'inline' | 'quiz';
    /** Read out after a done step of the quiz */
    doneLabel?: string;
}

export function StepIndicator({
    steps,
    current,
    label,
    onSelect,
    variant = 'inline',
    doneLabel,
}: StepIndicatorProps) {
    if (variant === 'quiz')
        return (
            <nav className="quiz-stepper" aria-label={label}>
                {steps.map((step, i) => (
                    <HudButton
                        key={step.id}
                        className="quiz-step"
                        data-done={!!step.done}
                        aria-current={step.id === current ? 'step' : undefined}
                        onClick={() => onSelect?.(step.id)}
                    >
                        <span className="quiz-step-dot">
                            {step.icon ?? i + 1}
                        </span>
                        <span className="quiz-step-label hud-sc">
                            {step.label}
                        </span>
                        {step.done && (
                            <span
                                className="sr-only"
                                data-testid="quiz-step-done"
                            >
                                {doneLabel}
                            </span>
                        )}
                    </HudButton>
                ))}
            </nav>
        );

    return (
        <ol
            aria-label={label}
            className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm"
        >
            {steps.map((step, i) => (
                <InlineStep
                    key={step.id}
                    step={step}
                    number={i + 1}
                    active={step.id === current}
                    onSelect={onSelect}
                />
            ))}
        </ol>
    );
}

function InlineStep({
    step,
    number,
    active,
    onSelect,
}: {
    step: IndicatorStep;
    number: number;
    active: boolean;
    onSelect?: (id: string) => void;
}) {
    const done = !!step.done && !active;

    const body = (
        <>
            <span
                className={cn(
                    'flex size-5 shrink-0 items-center justify-center rounded-full border text-xs',
                    active ? 'border-hud-accent' : 'border-hud-rule'
                )}
            >
                {done ? <Check className="size-3" aria-hidden /> : number}
            </span>
            <span className="min-w-0 text-left">
                {step.label}
                {step.detail && (
                    <span
                        data-slot="step-detail"
                        className="block truncate text-xs text-hud-muted"
                    >
                        {step.detail}
                    </span>
                )}
            </span>
        </>
    );

    return (
        <li
            aria-current={active ? 'step' : undefined}
            data-state={done ? 'done' : active ? 'current' : 'todo'}
            className={cn(
                active
                    ? 'text-hud-accent-fg'
                    : done
                      ? 'text-hud-ink'
                      : 'text-hud-muted'
            )}
        >
            {onSelect && !step.locked ? (
                <HudButton
                    className="flex items-center gap-1.5 rounded-lg px-1 py-0.5 hover:bg-hud-raised"
                    onClick={() => onSelect(step.id)}
                >
                    {body}
                </HudButton>
            ) : (
                <span
                    aria-disabled={onSelect ? true : undefined}
                    className="flex items-center gap-1.5 px-1 py-0.5"
                >
                    {body}
                </span>
            )}
        </li>
    );
}
