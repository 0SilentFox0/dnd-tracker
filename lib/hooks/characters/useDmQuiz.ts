'use client';

import { type FormEvent, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';

import { useCharacterForm } from './useCharacterForm';
import { useCharacterQuiz } from './useCharacterQuiz';
import { useCreateCharacter } from './useCharacters';
import { useFirstOption } from './useFirstOption';

import type { CharacterTypeValue } from '@/lib/constants/characters';
import { useCampaignMembers } from '@/lib/hooks/campaigns';
import { useUnsavedChangesGuard } from '@/lib/hooks/common';
import { useRaces } from '@/lib/hooks/races';
import {
    buildDefaultQuiz,
    type QuizCaps,
} from '@/lib/utils/characters/quiz/default-quiz';
import { subraceOptions } from '@/lib/utils/races/subrace-options';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { SystemSelection } from '@/lib/utils/rules/systems/catalog';
import { statColumnsOf } from '@/lib/utils/rules/systems/stats';
import type { CharacterFormData } from '@/types/characters';
import type { GameClassData } from '@/types/classes';

export type SendHero = ReturnType<typeof useCreateCharacter>['mutateAsync'];

/** Questions only the form of a system can draw */
export type SystemQuizCaps = Pick<
    QuizCaps,
    'backgrounds' | 'combat' | 'choices'
> & {
    /** The hero has its class rows, so no archetype is asked */
    classRows?: boolean;
};

export interface DmQuizOptions {
    campaignId: string;
    characterType: CharacterTypeValue;
    system: SystemSelection;
    caps?: SystemQuizCaps;
    classesById?: Record<string, GameClassData>;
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
    } = PLAIN,
    classesById,
    create,
}: DmQuizOptions) {
    const router = useRouter();

    const { members, isLoading: membersLoading } =
        useCampaignMembers(campaignId);

    const { data: races = [] } = useRaces(campaignId);

    const { mutateAsync: send, isSuccess: created } =
        useCreateCharacter(campaignId);

    const system = ruleSystemOf({ system: selection });

    const columns = statColumnsOf(system);

    const classes = columns.has('classes');

    const archetype = !!system.identity.archetypes && !classRows;

    const form = useCharacterForm({
        type: characterType,
        requireRace: system.lineage,
        requireClass: classes,
        seedCharacteristics: system.characteristics.defaults,
        recommendScores: classesById,
        classesById,
        heroForm: system.heroBuild?.form,
        onSubmit: async (data) => {
            await (create ? create(data, send) : send(data));
            router.push(
                `/campaigns/${campaignId}/dm/characters?type=${data.basicInfo.type}`
            );
        },
    });

    const { basicInfo, formData } = form;

    useFirstOption(
        basicInfo.data.race,
        system.lineage ? races[0]?.name : undefined,
        (name) => basicInfo.set('race', name)
    );

    const race = races.find((r) => r.name === basicInfo.data.race);

    const subraces = subraceOptions(race);

    const subrace = subraces.length > 0;

    const def = useMemo(
        () =>
            buildDefaultQuiz({
                lineage: system.lineage,
                alignments: system.identity.alignments,
                skills: !!system.progression.levels,
                classes,
                archetype,
                subrace,
                backgrounds,
                combat,
                choices,
            }),
        [system, classes, archetype, subrace, backgrounds, combat, choices]
    );

    const quiz = useCharacterQuiz({
        def,
        values: formData,
        role: 'dm',
        storageKey: `character-quiz:${campaignId}`,
    });

    // a default race or class is filled in by itself, so the form is compared by what only the DM can do
    const started =
        quiz.stepIndex > 0 ||
        !!basicInfo.data.name.trim() ||
        !!basicInfo.data.avatar;

    const [touched, setTouched] = useState(false);

    if (started && !touched) setTouched(true);

    useUnsavedChangesGuard(touched && !created);

    const answers = useQuizSubmit(quiz, form.actions.handleSubmit);

    return {
        campaignId,
        system,
        selection,
        hasClasses: classes,
        form,
        quiz,
        races,
        race,
        subraces,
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
