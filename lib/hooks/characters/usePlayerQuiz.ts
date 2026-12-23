'use client';

import { type FormEvent, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';

import { useArchetypeOptions } from './useArchetypeOptions';
import { useCharacterQuiz } from './useCharacterQuiz';
import { useChoiceRefs } from './useChoiceRefs';
import {
    type PlayerDraftFormOptions,
    usePlayerDraftForm,
} from './usePlayerDraftForm';
import { useSkillLedger } from './useSkillLedger';

import { useEscape } from '@/lib/hooks/common';
import { useRaces } from '@/lib/hooks/races';
import { useRuleSystem } from '@/lib/hooks/systems';
import { draftSectionAvailability } from '@/lib/utils/characters/draft-availability';
import {
    buildPlayerQuiz,
    type PlayerQuizValues,
} from '@/lib/utils/characters/quiz/player-quiz';
import { buildDraftPreview } from '@/lib/utils/characters/quiz/preview';
import { statColumnsOf } from '@/lib/utils/rules/systems/stats';

export function usePlayerQuiz(o: PlayerDraftFormOptions) {
    const t = useTranslations('characters.draft');

    const draft = usePlayerDraftForm(o);

    const { form, choices, submit, scoreStatus, reveal } = draft;

    const { values } = form;

    const refs = useChoiceRefs(o.campaignId, values.race);

    const { view: skillView } = useSkillLedger({
        campaignId: o.campaignId,
        refs,
        state: choices.data,
        classMode: choices.enabled,
        level: 1,
        scores: values,
    });

    const { options: archetypes } = useArchetypeOptions();

    const { system } = useRuleSystem({ campaignId: o.campaignId });

    const { data: races = [], isSuccess: racesLoaded } = useRaces(o.campaignId);

    const { choices: showChoices, skills: showSkills } = draftSectionAvailability({
        refsReady: refs.ready,
        raceChoices: refs.race?.choices?.length ?? 0,
        classMode: choices.enabled,
        classPicked: !!values.classId,
        hasSkills: !!skillView,
    });

    const classBased = !!form.classes;

    const hasArchetype = !!system && statColumnsOf(system).has('archetype');

    const scoresValid = scoreStatus.valid;

    const choiceIssues = submit.choiceIssues.length;

    const quizValues = useMemo<PlayerQuizValues>(
        () => ({
            draft: values,
            status: {
                classBased,
                hasArchetype,
                scoresValid,
                choiceIssues,
                showChoices,
                showSkills,
            },
        }),
        [
            values,
            classBased,
            hasArchetype,
            scoresValid,
            choiceIssues,
            showChoices,
            showSkills,
        ]
    );

    const def = useMemo(() => buildPlayerQuiz(), []);

    const quiz = useCharacterQuiz({
        def,
        values: quizValues,
        role: 'player',
        storageKey: `character-quiz:player:${o.campaignId}`,
    });

    const [revealed, setRevealed] = useState(false);

    const [seen, setSeen] = useState({
        error: submit.error,
        issues: submit.choiceIssues,
    });

    if (seen.error !== submit.error || seen.issues !== submit.choiceIssues) {
        setSeen({ error: submit.error, issues: submit.choiceIssues });

        if (submit.error) {
            setRevealed(true);
            quiz.goToFirstMissing();
        }
    }

    useEscape(reveal.rolling, reveal.skip, {
        target: 'window',
        observe: true,
    });

    const noRaces = racesLoaded && races.length === 0;

    const notice = reveal.rolling ? t('waitAnimation') : null;

    const blocker = noRaces ? t('noRaces') : null;

    const blockedReason = notice ?? blocker;

    const choicesListed =
        choiceIssues > 0 &&
        quiz.missing.some((m) => m.questionId === 'choices');

    const onSubmit = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();

        if (blockedReason) return;

        // choice issues may be stale, only submit.run recomputes them
        if (quiz.missing.some((m) => m.questionId !== 'choices')) {
            setRevealed(true);
            quiz.goToFirstMissing();

            return;
        }

        submit.run(refs.ready ? refs : undefined);
    };

    const display = reveal.rolling ? reveal.display : undefined;

    // a new draft carries a default class text that is not a pick in class mode
    const classUnpicked = classBased && !values.classId;

    const card = buildDraftPreview(
        classUnpicked ? { ...values, class: '' } : values,
        display
    );

    const avatar = display?.avatar;

    return {
        draft,
        quiz,
        refs,
        skillView,
        options: { races, archetypes },
        revealed,
        blockedReason,
        footer: {
            error: (choicesListed ? null : submit.error) ?? blocker,
            notice,
        },
        preview: {
            card,
            portraitRolling:
                avatar !== undefined && !reveal.settled.has('avatar'),
            portrait:
                (avatar !== undefined ? String(avatar) : values.avatar) ||
                undefined,
            facts: [card.race, card.className].filter(Boolean),
        },
        onSubmit,
    };
}

export type PlayerQuizView = ReturnType<typeof usePlayerQuiz>;
