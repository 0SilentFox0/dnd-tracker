'use client';

import { type FormEvent, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';

import { scoresOf } from './draft-form-helpers';
import { useChoiceRefs } from './useChoiceRefs';
import {
    type PlayerDraftFormOptions,
    usePlayerDraftForm,
} from './usePlayerDraftForm';
import { useQuizBackground } from './useQuizBackground';
import { useQuizBoard } from './useQuizBoard';
import { useSkillLedger } from './useSkillLedger';

import type { AbilityKey } from '@/lib/constants/abilities';
import {
    useArchetypeOptions,
    useCharacterQuiz,
    useFirstOption,
} from '@/lib/hooks/characters';
import { useEscape } from '@/lib/hooks/common';
import { useRaces } from '@/lib/hooks/races';
import { useRuleSystem } from '@/lib/hooks/systems';
import { heroFeatures } from '@/lib/utils/characters/quiz/features';
import { heroPortrait } from '@/lib/utils/characters/quiz/preview';
import { skillCards } from '@/lib/utils/characters/skills/cards';
import type { SkillLedgerView } from '@/lib/utils/characters/skills/ledger';
import type { SkillKey } from '@/lib/utils/rules/systems/skill-keys';
import { statColumnsOf } from '@/lib/utils/rules/systems/stats';
import {
    type ClassSkillChoice,
    classSkillChoice,
} from '@/systems/d20/rules/choices/class-skills';
import { classSaveKeys } from '@/systems/d20/rules/classes/saves';
import { boardDone, issueStep } from '@/systems/d20/rules/quiz/board';
import { buildDraftPreview } from '@/systems/d20/rules/quiz/draft-preview';
import {
    buildPlayerQuiz,
    type PlayerQuizValues,
} from '@/systems/d20/rules/quiz/player-quiz';
import type { GameClassData } from '@/types/classes';
import type { HeroFeature } from '@/types/quiz';

const BOARD_QUESTIONS = new Set(['combat', 'choices']);

const skillsBoard = ({
    view,
    scores,
    cls,
    pick,
}: {
    view: SkillLedgerView;
    scores: Record<AbilityKey, number>;
    cls: GameClassData | undefined;
    pick: ClassSkillChoice & { toggle: (skill: SkillKey) => void };
}) => ({
    cards: skillCards({
        view,
        scores,
        saves: { fromClass: classSaveKeys([{ class: cls ?? null }]) },
    }),
    budget: view.budget.map((row) =>
        row.source === 'class'
            ? { ...row, picked: pick.picked.length, allowed: pick.target }
            : row
    ),
    pick,
});

export function usePlayerQuiz(o: PlayerDraftFormOptions) {
    const t = useTranslations('characters.draft');

    const draft = usePlayerDraftForm(o);

    const { form, choices, submit, scoreStatus, reveal } = draft;

    const { values } = form;

    const refs = useChoiceRefs(o.campaignId, values.race);

    const { options: archetypes } = useArchetypeOptions();

    const { system } = useRuleSystem({ campaignId: o.campaignId });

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

    const { classSkills } = values;

    const classPick = useMemo(
        () => classSkillChoice(choices.data, refs, classSkills),
        [choices.data, refs, classSkills]
    );

    const pickedSkills = useMemo(
        () => Object.fromEntries(classPick.picked.map((skill) => [skill, 1])),
        [classPick]
    );

    const hero = useMemo(
        () => ({
            level: 1,
            scores: scoresOf(values),
            skills: pickedSkills,
            classMode: choices.enabled && !!values.classId,
        }),
        [values, pickedSkills, choices.enabled]
    );

    const board = useQuizBoard({
        refs,
        state: choices,
        hero,
        issues: submit.choiceIssues,
    });

    const { view: skillView } = useSkillLedger({
        campaignId: o.campaignId,
        refs,
        state: choices.data,
        classMode: choices.enabled,
        level: 1,
        scores: board.finalScores,
        manual: pickedSkills,
    });

    const classBased = !!form.classes;

    const background = useQuizBackground(refs, choices);

    const hasBackgrounds = classBased && background.options.length > 0;

    const hasArchetype = !!system && statColumnsOf(system).has('archetype');

    const scoresValid = scoreStatus.valid;

    const unclassed = classBased && !values.classId;

    const boardReady = refs.ready && !unclassed;

    const [combatReady, choicesReady] = useMemo(
        () =>
            [board.combat, board.choices].map(
                (items) =>
                    boardReady && boardDone(items, choices.data, refs, hero)
            ),
        [boardReady, board.combat, board.choices, choices.data, refs, hero]
    );

    const quizValues: PlayerQuizValues = {
        draft: values,
        status: {
            classBased,
            hasArchetype,
            hasBackgrounds,
            scoresValid,
            combatReady,
            skillsReady:
                boardReady && classPick.picked.length === classPick.target,
            choicesReady,
        },
    };

    const picksSkills = classPick.target > 0;

    const lineage = system?.lineage !== false;

    const alignments = system?.identity.alignments !== false;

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

    const [revealed, setRevealed] = useState(false);

    const [seen, setSeen] = useState({
        error: submit.error,
        issues: submit.choiceIssues,
    });

    if (seen.error !== submit.error || seen.issues !== submit.choiceIssues) {
        setSeen({ error: submit.error, issues: submit.choiceIssues });

        if (submit.error) {
            setRevealed(true);

            if (submit.choiceIssues.length === 0) quiz.goToFirstMissing();
            else quiz.goTo(issueStep(board.combat, submit.choiceIssues));
        }
    }

    useEscape(reveal.rolling, reveal.skip, {
        target: 'window',
        observe: true,
    });

    const noRaces = lineage && racesLoaded && races.length === 0;

    const notice = reveal.rolling ? t('waitAnimation') : null;

    const blocker = noRaces ? t('noRaces') : null;

    const blockedReason = notice ?? blocker;

    const boardListed =
        submit.choiceIssues.length > 0 &&
        quiz.missing.some((m) => BOARD_QUESTIONS.has(m.questionId));

    const onSubmit = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();

        if (blockedReason) return;

        const blocking = quiz.missing.find(
            ({ questionId }) =>
                !BOARD_QUESTIONS.has(questionId) &&
                (questionId !== 'skills' || refs.ready)
        );

        if (blocking) {
            setRevealed(true);
            quiz.goTo(blocking.stepId);

            return;
        }

        submit.run(refs.ready ? refs : undefined, quiz.canCreate);
    };

    const toggleSkill = (skill: SkillKey) => {
        const { picked, target } = classPick;

        if (picked.includes(skill))
            choices.setSkills(picked.filter((s) => s !== skill));
        else if (picked.length < target) choices.setSkills([...picked, skill]);
    };

    const display = reveal.rolling ? reveal.display : undefined;

    // a new draft carries a default class text that is not a pick in class mode
    const card = buildDraftPreview(
        {
            ...values,
            ...board.finalScores,
            ...(unclassed && { class: '' }),
        },
        display
    );

    const avatar = display?.avatar;

    const race = races.find((r) => r.name === card.race);

    const facts: { kind: HeroFeature['source']; text: string }[] = [
        ...(lineage ? [{ kind: 'race' as const, text: card.race }] : []),
        { kind: 'class', text: card.className },
        ...(hasBackgrounds
            ? [{ kind: 'background' as const, text: background.name ?? '' }]
            : []),
    ];

    return {
        draft,
        quiz,
        board,
        skills:
            hero.classMode && refs.ready && skillView
                ? skillsBoard({
                      view: skillView,
                      scores: board.finalScores,
                      cls,
                      pick: { ...classPick, toggle: toggleSkill },
                  })
                : null,
        options: { races, archetypes },
        background,
        revealed,
        blockedReason,
        footer: {
            error: (boardListed ? null : submit.error) ?? blocker,
            notice,
        },
        preview: {
            card,
            portraitRolling:
                avatar !== undefined && !reveal.settled.has('avatar'),
            portrait: heroPortrait(
                avatar !== undefined ? String(avatar) : values.avatar,
                race?.icon
            ),
            facts,
            features: heroFeatures({
                race,
                cls,
                feat: background.feat,
            }),
        },
        onSubmit,
    };
}

export type PlayerQuizView = ReturnType<typeof usePlayerQuiz>;
