'use client';

import { useMemo } from 'react';

import { useDraftStory } from './useDraftStory';
import { usePlayerQuizBoards } from './usePlayerQuizBoards';
import { usePlayerQuizSubmit } from './usePlayerQuizSubmit';
import { usePreselect } from './usePreselect';
import { useQuizBackground } from './useQuizBackground';

import {
    useArchetypeOptions,
    useCharacterQuiz,
    useRaces,
    useRuleSystem,
} from '@/lib/hooks/systems-kit';
import { useDraftLeaveGuard } from '@/systems/d20/hooks/hero/draft/useDraftLeaveGuard';
import {
    type PlayerDraftFormOptions,
    usePlayerDraftForm,
} from '@/systems/d20/hooks/hero/draft/usePlayerDraftForm';
import { useChoiceRefs } from '@/systems/d20/hooks/hero/useChoiceRefs';
import { boardDone } from '@/systems/d20/rules/quiz/board';
import { buildPlayerPreview } from '@/systems/d20/rules/quiz/player-preview';
import {
    buildPlayerQuiz,
    type PlayerQuizValues,
} from '@/systems/d20/rules/quiz/player-quiz';

const useBoardsDone = (
    ready: boolean,
    { combat, choices, hero }: ReturnType<typeof usePlayerQuizBoards>['board'],
    data: Parameters<typeof boardDone>[1],
    refs: Parameters<typeof boardDone>[2]
) =>
    useMemo(
        () => ({
            combatReady: ready && boardDone(combat, data, refs, hero),
            choicesReady: ready && boardDone(choices, data, refs, hero),
        }),
        [ready, combat, choices, data, refs, hero]
    );

export function usePlayerQuiz(o: PlayerDraftFormOptions) {
    const draft = usePlayerDraftForm(o);

    const { form, choices, scoreStatus, reveal } = draft;

    const { values } = form;

    const refs = useChoiceRefs(o.campaignId, values.race);

    const { system } = useRuleSystem({ campaignId: o.campaignId });

    const { options: archetypes } = useArchetypeOptions(
        system?.identity?.archetypes
    );

    const { data: races = [], isSuccess: racesLoaded } = useRaces(o.campaignId);

    usePreselect(o, {
        form,
        race: system?.lineage ? races[0]?.name : undefined,
    });

    const cls = form.classes?.list.find((c) => c.id === values.classId);

    const { board, classPick, skills } = usePlayerQuizBoards({
        campaignId: o.campaignId,
        refs,
        draft,
        cls,
    });

    const classBased = !!form.classes;

    const background = useQuizBackground(refs, choices);

    const hasBackgrounds = classBased && background.options.length > 0;

    const unclassed = classBased && !values.classId;

    const boardReady = refs.ready && !unclassed;

    const boardsDone = useBoardsDone(boardReady, board, choices.data, refs);

    const quizValues: PlayerQuizValues = {
        draft: values,
        status: {
            classBased,
            hasArchetype: !!system?.identity?.archetypes,
            hasBackgrounds,
            scoresValid: scoreStatus.valid,
            skillsReady:
                boardReady && classPick.picked.length === classPick.target,
            ...boardsDone,
        },
    };

    const story = useDraftStory(form);

    const picksSkills = classPick.target > 0;

    const lineage = !system || !!system.lineage;

    const alignments = !system || !!system.identity?.alignments;

    const def = useMemo(
        () => buildPlayerQuiz({ picksSkills, lineage, alignments }),
        [picksSkills, lineage, alignments]
    );

    const quiz = useCharacterQuiz({
        def,
        values: quizValues,
        role: 'player',
        storageKey: `character-quiz:player:${o.campaignId}`,
    });

    useDraftLeaveGuard({
        initial: o.initial,
        values,
        stepIndex: quiz.stepIndex,
        saved: draft.submit.isSuccess,
        answered: story.quiz.answered,
    });

    const { revealed, blockedReason, footer, onSubmit } = usePlayerQuizSubmit({
        draft,
        quiz,
        refs,
        combat: board.combat,
        story,
        noRaces: lineage && racesLoaded && races.length === 0,
    });

    return {
        draft,
        story,
        quiz,
        board,
        skills,
        options: { races, archetypes },
        background,
        revealed,
        blockedReason,
        footer,
        preview: buildPlayerPreview({
            // a new draft carries a default class text that is not a pick in class mode
            draft: {
                ...values,
                ...board.finalScores,
                ...(unclassed && { class: '' }),
            },
            display: reveal.rolling ? reveal.display : undefined,
            portraitSettled: reveal.settled.has('avatar'),
            races,
            cls,
            background,
            shows: { lineage, background: hasBackgrounds },
        }),
        onSubmit,
    };
}

export type PlayerQuizView = ReturnType<typeof usePlayerQuiz>;
