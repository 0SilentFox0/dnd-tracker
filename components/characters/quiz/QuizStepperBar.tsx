'use client';

import { useTranslations } from 'next-intl';

import { QuizStepper } from '@/components/quiz/QuizStepper';
import type { useCharacterQuiz } from '@/lib/hooks/characters';
import type { CharacterFormData } from '@/types/characters';

export function QuizStepperBar({
    quiz,
}: {
    quiz: ReturnType<typeof useCharacterQuiz<CharacterFormData>>;
}) {
    const t = useTranslations('characterQuiz');

    return (
        <QuizStepper
            steps={quiz.steps.map((s) => ({
                id: s.id,
                label: t(`step.${s.id}` as Parameters<typeof t>[0]),
                done:
                    quiz.progress[s.id].total > 0 &&
                    quiz.progress[s.id].filled === quiz.progress[s.id].total,
            }))}
            currentId={quiz.step.id}
            onSelect={quiz.goTo}
        />
    );
}
