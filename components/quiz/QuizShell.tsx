import type { ReactNode } from 'react';

import './quiz.css';

interface QuizShellProps {
    header: ReactNode;
    stepper: ReactNode;
    preview: ReactNode;
    footer: ReactNode;
    children: ReactNode;
}

export function QuizShell({
    header,
    stepper,
    preview,
    footer,
    children,
}: QuizShellProps) {
    return (
        <div className="quiz-shell">
            <section className="quiz-frame quiz-main">
                {header}
                {stepper}
                <hr className="quiz-rule" />
                <div className="quiz-content">{children}</div>
                <hr className="quiz-rule" />
                {footer}
            </section>
            <aside className="quiz-aside">{preview}</aside>
        </div>
    );
}
