'use client';

import { type ReactNode, useLayoutEffect, useRef } from 'react';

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
    const ref = useRef<HTMLDivElement>(null);

    useLayoutEffect(() => {
        const el = ref.current;

        if (!el) return;

        const fit = () => {
            const doc = document.documentElement;

            const rect = el.getBoundingClientRect();

            const top = rect.top + window.scrollY;

            const below = doc.scrollHeight - (rect.bottom + window.scrollY);

            el.style.setProperty('--quiz-offset', `${top + below}px`);
        };

        fit();

        window.addEventListener('resize', fit);

        return () => window.removeEventListener('resize', fit);
    }, []);

    return (
        <div ref={ref} className="quiz-shell">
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
