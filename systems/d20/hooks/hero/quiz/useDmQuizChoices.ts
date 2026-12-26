import { type Dispatch, type SetStateAction, useEffect, useMemo } from 'react';

import { useQuizBackground } from './useQuizBackground';
import { useQuizBoard } from './useQuizBoard';
import { useSkillLedger } from './useSkillLedger';

import { CREATION_SKILL_LEVELS, type SkillLevel } from '@/lib/utils/systems-kit/hero';
import type { ChoiceRefsView } from '@/systems/d20/hooks/hero/useChoiceRefs';
import { formChoicesState, withChoicesState } from '@/systems/d20/rules/choices/state';
import { prunePicks } from '@/systems/d20/rules/choices/walk';
import type { ChoiceIssue, ChoicesState } from '@/systems/d20/types/choices';
import type { CharacterFormData } from '@/types/characters';

interface DmQuizChoicesOptions {
    campaignId: string;
    refs: ChoiceRefsView;
    form: {
        data: CharacterFormData;
        set: Dispatch<SetStateAction<CharacterFormData>>;
        setSkillLevel: (skill: string, level: SkillLevel) => void;
    };
    classMode: { enabled: boolean; hero: boolean };
    issues: { list: readonly ChoiceIssue[]; clear: () => void };
}

/** Everything the DM quiz reads from the choices in the form: boards, background and the skill ledger */
export function useDmQuizChoices({
    campaignId,
    refs,
    form: { data, set, setSkillLevel },
    classMode,
    issues,
}: DmQuizChoicesOptions) {
    const { choices: formChoices, abilityScores } = data;

    const { classes, level } = data.basicInfo;

    const { skills } = data.skills;

    // picks above a lowered level are hidden, not erased: raising it back returns them
    const state = useMemo(() => {
        const all = formChoicesState({
            choices: formChoices,
            basicInfo: { classes },
        });

        return refs.ready ? prunePicks(all, refs, { level }).state : all;
    }, [formChoices, classes, refs, level]);

    const choices = {
        data: state,
        set: (next: ChoicesState) => {
            issues.clear();
            set((prev) => withChoicesState(prev, next));
        },
    };

    const board = useQuizBoard({
        refs,
        state: choices,
        hero: {
            level,
            scores: abilityScores,
            skills,
            classMode: classMode.hero,
        },
        issues: issues.list,
    });

    const ledger = useSkillLedger({
        campaignId,
        refs,
        state,
        classMode: classMode.hero,
        level,
        scores: board.finalScores,
        manual: skills,
        setSkillLevel,
        levels: CREATION_SKILL_LEVELS,
    });

    const background = useQuizBackground(refs, choices);

    const { name } = background;

    useEffect(() => {
        if (!classMode.enabled || name === undefined) return;

        set((prev) =>
            prev.basicInfo.background === name
                ? prev
                : {
                      ...prev,
                      basicInfo: { ...prev.basicInfo, background: name },
                  }
        );
    }, [classMode.enabled, name, set]);

    return { board, ledger, background };
}
