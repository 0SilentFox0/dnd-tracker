'use client';

import type { ComponentType } from 'react';
import { useTranslations } from 'next-intl';

import {
    ChecklistIcon,
    CrossedSwordsIcon,
    SpellBookIcon,
} from '@/components/hud/icons/battle/game';
import type { GameIconProps } from '@/components/hud/icons/battle/game/types';
import { CompassStarIcon, DieIcon, HeroIcon } from '@/components/quiz/QuizIcons';
import { QuizStepper } from '@/components/quiz/QuizStepper';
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
        <QuizStepper
            steps={quiz.steps.map((s) => {
                const Icon = STEP_ICON[s.id];

                return {
                id: s.id,
                icon: Icon && <Icon aria-hidden />,
                label: t(`step.${s.id}` as Parameters<typeof t>[0]),
                done:
                    quiz.progress[s.id].total > 0 &&
                    quiz.progress[s.id].filled === quiz.progress[s.id].total,
                };
            })}
            currentId={quiz.step.id}
            onSelect={quiz.goTo}
            labels={{ nav: t('stepper.label'), done: t('stepper.done') }}
        />
    );
}
