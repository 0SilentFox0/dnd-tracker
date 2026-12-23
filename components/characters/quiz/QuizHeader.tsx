'use client';

import type { ReactNode } from 'react';

interface QuizHeaderProps {
    title: string;
    subtitle: string;
    children?: ReactNode;
}

export function QuizHeader({ title, subtitle, children }: QuizHeaderProps) {
    return (
        <div className="flex items-start justify-between gap-3">
            <div>
                <h2 className="quiz-title hud-sc text-2xl">{title}</h2>
                <p className="quiz-subtitle text-sm text-hud-muted">
                    {subtitle}
                </p>
            </div>
            {children}
        </div>
    );
}
