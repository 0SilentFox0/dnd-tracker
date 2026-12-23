'use client';

import type { ReactNode } from 'react';

interface QuizHeaderProps {
    title: string;
    subtitle: string;
    children?: ReactNode;
}

export function QuizHeader({ title, subtitle, children }: QuizHeaderProps) {
    return (
        <div className="quiz-header">
            <span className="quiz-emblem" aria-hidden>
                <svg viewBox="0 0 48 48" fill="none" stroke="currentColor">
                    <circle cx="24" cy="24" r="13" strokeWidth="1.2" />
                    <path
                        d="M24 1l4 19 19 4-19 4-4 19-4-19-19-4 19-4z"
                        fill="currentColor"
                        fillOpacity=".85"
                    />
                    <path d="M12 12l8 8m8 8l8 8m0-24l-8 8m-8 8l-8 8" />
                </svg>
            </span>
            <div className="quiz-header-text">
                <h2 className="quiz-title hud-sc text-2xl">{title}</h2>
                <p className="quiz-subtitle text-sm text-hud-muted">
                    {subtitle}
                </p>
            </div>
            {children}
        </div>
    );
}
