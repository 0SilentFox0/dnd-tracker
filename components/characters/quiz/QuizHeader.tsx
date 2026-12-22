'use client';

import { useTranslations } from 'next-intl';

import { HudSegmented } from '@/components/hud';
import type { useCharacterQuiz } from '@/lib/hooks/characters';
import type { CharacterFormData } from '@/types/characters';
import type { QuizMode } from '@/types/quiz';

export function QuizHeader({
    quiz,
}: {
    quiz: ReturnType<typeof useCharacterQuiz<CharacterFormData>>;
}) {
    const t = useTranslations('characterQuiz');

    return (
        <div className="flex items-start justify-between gap-3">
            <div>
                <h2 className="quiz-title hud-sc text-2xl">
                    {t('title')}
                </h2>
                <p className="quiz-subtitle text-sm text-hud-muted">
                    {t('subtitle')}
                </p>
            </div>
            <HudSegmented
                id="quiz-mode"
                label={t('title')}
                value={quiz.mode}
                onValueChange={(v) =>
                    quiz.setMode(v as QuizMode)
                }
                options={[
                    { value: 'quick', label: t('mode.quick') },
                    {
                        value: 'advanced',
                        label: t('mode.advanced'),
                    },
                ]}
            />
        </div>
    );
}
