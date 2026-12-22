import type { ReactNode } from 'react';

interface QuizQuestionProps {
    index: number;
    title: string;
    hint?: string;
    invalid?: boolean;
    children: ReactNode;
}

export function QuizQuestion({
    index,
    title,
    hint,
    invalid,
    children,
}: QuizQuestionProps) {
    return (
        <section className="quiz-q" data-invalid={invalid ? 'true' : undefined}>
            <div className="quiz-q-head">
                <span className="quiz-q-index" aria-hidden>
                    {index}
                </span>
                <div className="min-w-0">
                    <h3 className="hud-sc text-lg text-hud-ink">{title}</h3>
                    {hint && (
                        <p className="quiz-q-hint text-sm text-hud-muted">
                            {hint}
                        </p>
                    )}
                </div>
            </div>
            <div className="quiz-q-body">{children}</div>
        </section>
    );
}
