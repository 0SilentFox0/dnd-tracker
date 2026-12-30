import { useMemo } from 'react';

import {
    buildDefaultQuiz,
    type QuizCaps,
} from '@/lib/utils/characters/quiz/default-quiz';
import type { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { CharacterFormData } from '@/types/characters';
import type { QuizQuestion } from '@/types/characters/quiz';
import type { Race } from '@/types/content/races';

interface DefaultQuizInput extends Pick<
    QuizCaps,
    'backgrounds' | 'combat' | 'choices'
> {
    classes: boolean;
    archetype: boolean;
    race?: Race;
    raceQuestions?: (race?: Race) => QuizQuestion<CharacterFormData>[];
}

export function useDefaultQuizDef(
    system: ReturnType<typeof ruleSystemOf>,
    {
        classes,
        archetype,
        race,
        raceQuestions,
        backgrounds,
        combat,
        choices,
    }: DefaultQuizInput
) {
    return useMemo(
        () =>
            buildDefaultQuiz({
                lineage: !!system.lineage,
                alignments: !!system.identity?.alignments,
                skills: !!system.progression.levels,
                classes,
                archetype,
                extraBasics: raceQuestions?.(race),
                backgrounds,
                combat,
                choices,
            }),
        [
            system,
            classes,
            archetype,
            race,
            raceQuestions,
            backgrounds,
            combat,
            choices,
        ]
    );
}
