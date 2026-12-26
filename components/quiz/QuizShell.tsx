'use client';

import {
    type KeyboardEvent,
    type ReactNode,
    useLayoutEffect,
    useRef,
} from 'react';

import './quiz.css';
import './quiz-boards.css';
import './picks.css';

interface QuizShellProps {
    header: ReactNode;
    stepper: ReactNode;
    preview: ReactNode;
    footer: ReactNode;
    children: ReactNode;
}

const ENTER_ACTIVATES = new Set(['submit', 'button', 'reset', 'image', 'file']);

const blockEnterSubmit = (e: KeyboardEvent<HTMLElement>) => {
    const el = e.target;

    if (
        e.key === 'Enter' &&
        el instanceof HTMLInputElement &&
        !ENTER_ACTIVATES.has(el.type) &&
        // React bubbles keys from portaled dialogs, which submit their own forms
        e.currentTarget.contains(el)
    )
        e.preventDefault();
};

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
            // measured at full height, so slack under a short page is not counted
            el.style.setProperty('--quiz-offset', '0px');

            const doc = document.documentElement;

            const rect = el.getBoundingClientRect();

            const top = rect.top + window.scrollY;

            const below = doc.scrollHeight - (rect.bottom + window.scrollY);

            el.style.setProperty('--quiz-offset', `${top + below}px`);
        };

        fit();

        window.addEventListener('resize', fit);

        let frame = 0;

        // blocks above the shell (onboarding hint) appear and leave after mount
        const observer = new ResizeObserver(() => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(fit);
        });

        const page = el.closest('.hud-page');

        if (page) observer.observe(page);

        return () => {
            window.removeEventListener('resize', fit);
            cancelAnimationFrame(frame);
            observer.disconnect();
        };
    }, []);

    return (
        <div ref={ref} className="quiz-shell" onKeyDown={blockEnterSubmit}>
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
