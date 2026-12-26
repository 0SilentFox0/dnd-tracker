'use client';

import { useMemo } from 'react';

import { usePlayerQuizBoards } from './usePlayerQuizBoards';
import { usePlayerQuizSubmit } from './usePlayerQuizSubmit';
import { useQuizBackground } from './useQuizBackground';

import {
    useArchetypeOptions,
    useCharacterQuiz,
    useFirstOption,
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

    // a saved draft keeps its own answers, a generated hero brings them
    const preselect = !o.characterId && o.initial !== 'generate';

    useFirstOption(
        values.race,
        preselect && system?.lineage ? races[0]?.name : undefined,
        (name) => form.set('race', name)
    );

    useFirstOption(
        values.classId,
        preselect ? form.classes?.list[0]?.id : undefined,
        (id) => form.classes?.set(id)
    );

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
    });

    const { revealed, blockedReason, footer, onSubmit } = usePlayerQuizSubmit({
        draft,
        quiz,
        refs,
        combat: board.combat,
        noRaces: lineage && racesLoaded && races.length === 0,
    });

    return {
        draft,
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
