'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { QuizQuestion } from '@/components/quiz/QuizQuestion';
import type { CharacterQuizView } from '@/lib/hooks/characters';

export type QuizRenderers = Record<
    string,
    (state: { invalid: boolean }) => ReactNode
>;

interface QuizQuestionListProps<V> {
    quiz: CharacterQuizView<V>;
    renderers: QuizRenderers;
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
            {questions.map((q) => {
                const invalid =
                    revealed && quiz.missing.some((m) => m.questionId === q.id);

                return (
                    <QuizQuestion
                        key={q.id}
                        index={stepQuestions.indexOf(q) + 1}
                        title={t(`q.${q.id}.title` as Parameters<typeof t>[0])}
                        hint={t(`q.${q.id}.hint` as Parameters<typeof t>[0])}
                        invalid={invalid}
                    >
                        {renderers[q.id]({ invalid })}
                    </QuizQuestion>
                );
            })}
        </>
    );
}
