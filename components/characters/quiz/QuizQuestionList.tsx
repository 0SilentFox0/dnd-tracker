'use client';

import { Fragment, type ReactNode } from 'react';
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

    const questions = quiz.questions.filter(
        (q) => renderers[q.id] && !q.extra
    );

    return (
        <>
            {questions.map((q) => {
                const invalid =
                    revealed && quiz.missing.some((m) => m.questionId === q.id);

                if (q.kind === 'board')
                    return (
                        <Fragment key={q.id}>
                            {renderers[q.id]({ invalid })}
                        </Fragment>
                    );

                return (
                    <QuizQuestion
                        key={q.id}
                        index={questions.indexOf(q) + 1}
                        title={t(`q.${q.id}.title` as Parameters<typeof t>[0])}
                        hint={t(
                            `q.${q.hintKey ?? `${q.id}.hint`}` as Parameters<
                                typeof t
                            >[0]
                        )}
                        invalid={invalid}
                        half={q.half}
                    >
                        {renderers[q.id]({ invalid })}
                    </QuizQuestion>
                );
            })}
        </>
    );
}
