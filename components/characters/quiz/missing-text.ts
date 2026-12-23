import type { useTranslations } from 'next-intl';

import type { CharacterQuizView } from '@/lib/hooks/characters';

type QuizT = ReturnType<typeof useTranslations<'characterQuiz'>>;

export const missingText = <V>(
    quiz: Pick<CharacterQuizView<V>, 'missing'>,
    t: QuizT
): string =>
    [...new Set(quiz.missing.map((m) => m.questionId))]
        .map((id) => t(`missing.${id}` as Parameters<QuizT>[0]))
        .join(' · ');
