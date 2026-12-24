'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { SelectQuestion } from '@/components/quiz/SelectQuestion';
import { useTranslator } from '@/lib/i18n/use-translator';
import type { QuizBackgroundView } from '@/systems/d20/hooks/hero';

interface QuizBackgroundQuestionProps {
    background: QuizBackgroundView;
    action?: ReactNode;
}

export function QuizBackgroundQuestion({
    background: { id, feat, options, pick },
    action,
}: QuizBackgroundQuestionProps) {
    const t = useTranslations('characterQuiz');

    const tg = useTranslator('gameTerms');

    const picked = options.find((b) => b.id === id);

    const gains = [
        ...(picked?.skillProficiencies ?? []).map((s) => tg(`dndSkills.${s}`)),
        ...(feat ? [feat.name] : []),
    ];

    return (
        <SelectQuestion
            options={options.map((b) => ({
                id: b.id,
                label: b.name,
                image: b.icon ?? undefined,
            }))}
            value={id}
            onChange={pick}
            description={gains.join(' · ') || t('q.background.hint')}
            placeholder={t('q.background.placeholder')}
            noneLabel={t('q.background.none')}
            action={action}
        />
    );
}
