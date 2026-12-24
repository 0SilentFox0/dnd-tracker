'use client';

import type { ComponentType } from 'react';
import { useTranslations } from 'next-intl';

import { StepIndicator } from '@/components/common/shell/StepIndicator';
import {
    ChecklistIcon,
    CrossedSwordsIcon,
    SpellBookIcon,
} from '@/components/hud/icons/battle/game';
import type { GameIconProps } from '@/components/hud/icons/battle/game/types';
import { CompassStarIcon, DieIcon, HeroIcon } from '@/components/quiz/QuizIcons';
import type { CharacterQuizView } from '@/lib/hooks/characters';

const STEP_ICON: Record<string, ComponentType<GameIconProps>> = {
    basics: HeroIcon,
    combat: CrossedSwordsIcon,
    abilities: CompassStarIcon,
    skills: ChecklistIcon,
    choices: DieIcon,
    story: SpellBookIcon,
};

export function QuizStepperBar<V>({ quiz }: { quiz: CharacterQuizView<V> }) {
    const t = useTranslations('characterQuiz');

    return (
        <StepIndicator
            variant="quiz"
            steps={quiz.steps.map((s) => {
                const Icon = STEP_ICON[s.id];

                const { filled, total } = quiz.progress[s.id];

                return {
                    id: s.id,
                    icon: Icon && <Icon aria-hidden />,
                    label: t(`step.${s.id}` as Parameters<typeof t>[0]),
                    done: total > 0 && filled === total,
                };
            })}
            current={quiz.step.id}
            onSelect={quiz.goTo}
            label={t('stepper.label')}
            doneLabel={t('stepper.done')}
        />
    );
}
