import { type ReactNode, useId } from 'react';

interface QuizQuestionProps {
    index: number;
    title: string;
    hint?: string;
    invalid?: boolean;
    half?: boolean;
    children: ReactNode;
}

export function QuizQuestion({
    index,
    title,
    hint,
    invalid,
    half,
    children,
}: QuizQuestionProps) {
    const headingId = useId();

    return (
        <section
            className="quiz-q"
            data-invalid={invalid ? 'true' : undefined}
            data-half={half ? 'true' : undefined}
        >
            <div className="quiz-q-head">
                <span className="quiz-q-index" aria-hidden>
                    {index}
                </span>
                <div className="min-w-0">
                    <h3 id={headingId} className="hud-sc text-lg text-hud-ink">
                        {title}
                    </h3>
                    {hint && (
                        <p className="quiz-q-hint text-sm text-hud-muted">
                            {hint}
                        </p>
                    )}
                </div>
            </div>
            <div
                className="quiz-q-body"
                role="group"
                aria-labelledby={headingId}
            >
                {children}
            </div>
        </section>
    );
}
