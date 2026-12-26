'use client';

import { type FormEvent, useMemo, useState } from 'react';

import { useCharacterQuiz } from './useCharacterQuiz';
import { useFirstOption } from './useFirstOption';
import { useQuizLeaveGuard } from './useQuizLeaveGuard';
import { useStartInitiative } from './useStartInitiative';

import type { CharacterTypeValue } from '@/lib/constants/characters';
import {
    useCampaignMembers,
    useCampaignScales,
} from '@/lib/hooks/campaigns';
import { useCharacterForm } from '@/lib/hooks/characters/editor/useCharacterForm';
import { useCreateCharacter } from '@/lib/hooks/characters/useCharacters';
import { useNavigateFresh } from '@/lib/hooks/common';
import { useRaces } from '@/lib/hooks/races';
import {
    buildDefaultQuiz,
    type QuizCaps,
} from '@/lib/utils/characters/quiz/default-quiz';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { SystemSelection } from '@/lib/utils/rules/systems/catalog';
import { statColumnsOf } from '@/lib/utils/rules/systems/stats';
import type { CharacterFormData } from '@/types/characters';
import type { HeroClassRow } from '@/types/characters/hero-classes';
import type { QuizQuestion } from '@/types/characters/quiz';
import type { Race } from '@/types/content/races';

export type SendHero = ReturnType<typeof useCreateCharacter>['mutateAsync'];

/** Questions only the form of a system can draw */
export type SystemQuizCaps = Pick<
    QuizCaps,
    'backgrounds' | 'combat' | 'choices'
> & {
    /** The hero has its class rows, so no archetype is asked */
    classRows?: boolean;
    /** Extra basics questions the picked race brings; keep the function stable */
    raceQuestions?: (race?: Race) => QuizQuestion<CharacterFormData>[];
};

export interface DmQuizOptions {
    campaignId: string;
    characterType: CharacterTypeValue;
    system: SystemSelection;
    caps?: SystemQuizCaps;
    classesById?: Record<string, HeroClassRow>;
    /** Wraps the request: what the system cleans up before it and tells after it */
    create?: (data: CharacterFormData, send: SendHero) => Promise<unknown>;
}

const PLAIN: SystemQuizCaps = {};

/** Missing answers are marked only after the first try to create the hero */
function useQuizSubmit(
    quiz: Pick<
        ReturnType<typeof useCharacterQuiz>,
        'canCreate' | 'goTo' | 'goToFirstMissing'
    >,
    submit: (e: FormEvent<HTMLFormElement>) => unknown
) {
    const [revealed, setRevealed] = useState(false);

    return {
        revealed,
        /** Opens the step of a refused answer */
        reveal: (stepId: string) => {
            setRevealed(true);
            quiz.goTo(stepId);
        },
        onSubmit: (e: FormEvent<HTMLFormElement>) => {
            if (quiz.canCreate) return void submit(e);

            e.preventDefault();
            setRevealed(true);
            quiz.goToFirstMissing();
        },
    };
}

/** State of the DM creation quiz every system shares */
export function useDmQuiz({
    campaignId,
    characterType,
    system: selection,
    caps: {
        backgrounds = false,
        combat = false,
        choices = false,
        classRows = false,
        raceQuestions,
    } = PLAIN,
    classesById,
    create,
}: DmQuizOptions) {
    const navigateFresh = useNavigateFresh();

    const { members, isLoading: membersLoading } =
        useCampaignMembers(campaignId);

    const { data: races = [] } = useRaces(campaignId);

    const { mutateAsync: send, isSuccess: created } =
        useCreateCharacter(campaignId);

    const system = ruleSystemOf({ system: selection });

    const columns = statColumnsOf(system);

    const classes = columns.has('classes');

    const archetype = !!system.identity?.archetypes && !classRows;

    const form = useCharacterForm({
        type: characterType,
        requireRace: !!system.lineage,
        requireClass: classes,
        seedCharacteristics: system.characteristics.defaults,
        recommendScores: classesById,
        classesById,
        heroForm: system.heroBuild?.form,
        onSubmit: async (data) => {
            await (create ? create(data, send) : send(data));
            navigateFresh(
                `/campaigns/${campaignId}/dm/characters?type=${data.basicInfo.type}`
            );
        },
    });

    const { basicInfo, formData } = form;

    useStartInitiative(campaignId, form.combatStats);

    useFirstOption(
        basicInfo.data.race,
        system.lineage ? races[0]?.name : undefined,
        (name) => basicInfo.set('race', name)
    );

    const race = races.find((r) => r.name === basicInfo.data.race);

    const def = useMemo(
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

    const quiz = useCharacterQuiz({
        def,
        values: formData,
        role: 'dm',
        storageKey: `character-quiz:${campaignId}`,
    });

    useQuizLeaveGuard(
        quiz.stepIndex > 0 ||
            !!basicInfo.data.name.trim() ||
            !!basicInfo.data.avatar,
        created
    );

    const answers = useQuizSubmit(quiz, form.actions.handleSubmit);

    return {
        campaignId,
        scales: useCampaignScales(campaignId),
        system,
        selection,
        hasClasses: classes,
        form,
        quiz,
        races,
        race,
        members,
        ...answers,
        status: {
            error: form.status.error,
            pending: form.status.isLoading || created,
            disabled: membersLoading,
        },
    };
}

export type DmQuiz = ReturnType<typeof useDmQuiz>;
