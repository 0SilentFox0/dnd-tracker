'use client';

import { useTranslations } from 'next-intl';

import { HudSegmented } from '@/components/hud';
import type { CharacterQuizView } from '@/lib/hooks/characters';
import type { QuizMode } from '@/types/characters/quiz';

export function QuizModeToggle<V>({ quiz }: { quiz: CharacterQuizView<V> }) {
    const t = useTranslations('characterQuiz');

    return (
        <HudSegmented
            id="quiz-mode"
            label={t('mode.label')}
            value={quiz.mode}
            onValueChange={(v) => quiz.setMode(v as QuizMode)}
            options={[
                { value: 'quick', label: t('mode.quick') },
                { value: 'advanced', label: t('mode.advanced') },
            ]}
        />
    );
}
