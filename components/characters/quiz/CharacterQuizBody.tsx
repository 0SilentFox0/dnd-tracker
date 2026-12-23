'use client';

import type { ReactNode } from 'react';

import { QuizQuestionList, type QuizRenderers } from './QuizQuestionList';
import { QuizStepperBar } from './QuizStepperBar';

import { QuizBusyGuard } from '@/components/quiz/QuizBusyGuard';
import { QuizShell } from '@/components/quiz/QuizShell';
import type { CharacterQuizView } from '@/lib/hooks/characters';

interface CharacterQuizBodyProps<V> {
    quiz: CharacterQuizView<V>;
    renderers: QuizRenderers;
    revealed: boolean;
    slots: { header: ReactNode; preview: ReactNode; footer: ReactNode };
    busy?: { on: boolean; onSkip: () => void };
}

export function CharacterQuizBody<V>({
    quiz,
    renderers,
    revealed,
    slots,
    busy,
}: CharacterQuizBodyProps<V>) {
    const list = (
        <QuizQuestionList
            quiz={quiz}
            renderers={renderers}
            revealed={revealed}
        />
    );

    return (
        <QuizShell
            header={slots.header}
            stepper={<QuizStepperBar quiz={quiz} />}
            preview={slots.preview}
            footer={slots.footer}
        >
            {busy ? (
                <QuizBusyGuard busy={busy.on} onSkip={busy.onSkip}>
                    {list}
                </QuizBusyGuard>
            ) : (
                list
            )}
        </QuizShell>
    );
}
