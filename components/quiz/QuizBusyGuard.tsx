'use client';

import type { ReactNode } from 'react';

interface QuizBusyGuardProps {
    busy: boolean;
    onSkip: () => void;
    children: ReactNode;
}

export function QuizBusyGuard({ busy, onSkip, children }: QuizBusyGuardProps) {
    return (
        <fieldset
            disabled={busy}
            aria-busy={busy || undefined}
            className="quiz-busy"
        >
            {children}
            {busy && (
                <div
                    aria-hidden
                    data-testid="quiz-busy-overlay"
                    className="absolute inset-0 z-10"
                    onClick={onSkip}
                />
            )}
        </fieldset>
    );
}
