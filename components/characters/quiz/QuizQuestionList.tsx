'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { QuizQuestion } from '@/components/quiz/QuizQuestion';
import type { CharacterQuizView } from '@/lib/hooks/characters';

interface QuizQuestionListProps<V> {
    quiz: CharacterQuizView<V>;
    renderers: Record<string, () => ReactNode>;
    revealed: boolean;
}

export function QuizQuestionList<V>({
    quiz,
    renderers,
    revealed,
}: QuizQuestionListProps<V>) {
    const t = useTranslations('characterQuiz');

    const stepQuestions = quiz.questions.filter((q) => renderers[q.id]);

    const questions = stepQuestions.filter((q) =>
        quiz.screen.questions.some((sq) => sq.id === q.id)
    );

    return (
        <>
            {questions.map((q) => (
                <QuizQuestion
                    key={q.id}
                    index={stepQuestions.indexOf(q) + 1}
                    title={t(`q.${q.id}.title` as Parameters<typeof t>[0])}
                    hint={t(`q.${q.id}.hint` as Parameters<typeof t>[0])}
                    invalid={
                        revealed &&
                        quiz.missing.some((m) => m.questionId === q.id)
                    }
                >
                    {renderers[q.id]()}
                </QuizQuestion>
            ))}
        </>
    );
}
