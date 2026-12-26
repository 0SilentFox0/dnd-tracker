'use client';

import { useMemo } from 'react';

import { useQuizBoard } from './useQuizBoard';
import { useSkillLedger } from './useSkillLedger';

import type { SkillKey } from '@/lib/utils/rules/systems/skill-keys';
import { skillCards } from '@/lib/utils/systems-kit/hero';
import { scoresOf } from '@/systems/d20/hooks/hero/draft/form-helpers';
import type { usePlayerDraftForm } from '@/systems/d20/hooks/hero/draft/usePlayerDraftForm';
import type { ChoiceRefsView } from '@/systems/d20/hooks/hero/useChoiceRefs';
import { classSkillChoice } from '@/systems/d20/rules/choices/sources/class-skills';
import { classSaveKeys } from '@/systems/d20/rules/classes/saves';
import type { GameClassData } from '@/systems/d20/types/classes';

/** The boards of combat, choices and class skills of a hero being created */
export function usePlayerQuizBoards({
    campaignId,
    refs,
    draft: { form, choices, submit },
    cls,
}: {
    campaignId: string;
    refs: ChoiceRefsView;
    draft: ReturnType<typeof usePlayerDraftForm>;
    cls: GameClassData | undefined;
}) {
    const { values } = form;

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

    const { view } = useSkillLedger({
        campaignId,
        refs,
        state: choices.data,
        classMode: choices.enabled,
        level: 1,
        scores: board.finalScores,
        manual: pickedSkills,
    });

    const { picked, target } = classPick;

    const toggle = (skill: SkillKey) => {
        if (picked.includes(skill))
            choices.setSkills(picked.filter((s) => s !== skill));
        else if (picked.length < target) choices.setSkills([...picked, skill]);
    };

    const ledger = hero.classMode && refs.ready ? view : null;

    return {
        board,
        classPick,
        skills: ledger && {
            cards: skillCards({
                view: ledger,
                scores: board.finalScores,
                saves: { fromClass: classSaveKeys([{ class: cls ?? null }]) },
            }),
            budget: ledger.budget.map((row) =>
                row.source === 'class'
                    ? { ...row, picked: picked.length, allowed: target }
                    : row
            ),
            pick: { ...classPick, toggle },
        },
    };
}
