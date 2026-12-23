import { type ReactNode, useId } from 'react';

interface BoardSectionProps {
    index: number;
    title: string;
    note: ReactNode;
    invalid?: boolean;
    children: ReactNode;
}

export function BoardSection({
    index,
    title,
    note,
    invalid,
    children,
}: BoardSectionProps) {
    const id = useId();

    return (
        <section
            className="quiz-q"
            aria-labelledby={id}
            data-invalid={invalid || undefined}
        >
            <div className="quiz-q-head">
                <span className="quiz-q-index" aria-hidden>
                    {index}
                </span>
                <h3 id={id} className="hud-sc text-hud-ink">
                    {title}
                </h3>
                <span className="quiz-q-note">{note}</span>
            </div>
            <div className="quiz-q-body">{children}</div>
        </section>
    );
}
