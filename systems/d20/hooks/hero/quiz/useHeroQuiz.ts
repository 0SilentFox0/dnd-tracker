'use client';

import { useEffect, useRef, useState } from 'react';

import { useDmQuizChoices } from './useDmQuizChoices';
import { useOpenSpellPicks } from './useOpenSpellPicks';
import { type QuizCreateLive, useQuizCreate } from './useQuizCreate';

import type { CharacterTypeValue } from '@/lib/constants/characters';
import { useDmQuiz, useFirstOption, useRaces } from '@/lib/hooks/systems-kit';
import type { SystemSelection } from '@/lib/utils/rules/systems/catalog';
import { useClassMode } from '@/systems/d20/hooks/classes';
import { useChoiceRefs } from '@/systems/d20/hooks/hero/useChoiceRefs';
import { useClassEntriesField } from '@/systems/d20/hooks/hero/useClassEntriesField';
import { issueStep } from '@/systems/d20/rules/quiz/board';
import { subraceQuestions } from '@/systems/d20/rules/quiz/subrace-question';

/** The DM quiz with classes, a background and the boards of picks */
export function useHeroQuiz({
    campaignId,
    ...target
}: {
    campaignId: string;
    characterType: CharacterTypeValue;
    system: SystemSelection;
}) {
    const classMode = useClassMode(campaignId);

    const { data: races = [] } = useRaces(campaignId);

    const live = useRef<QuizCreateLive>({ refs: null, openSpells: 0 });

    const { create, issues, clearIssues } = useQuizCreate(live);

    const dm = useDmQuiz({
        ...target,
        campaignId,
        classesById: classMode.byId,
        create,
        caps: {
            combat: true,
            raceQuestions: subraceQuestions,
            backgrounds: classMode.enabled,
            classRows: classMode.enabled,
            // any race, not the picked one: the set of steps must not jump
            choices:
                classMode.enabled || races.some((r) => r.choices?.length),
        },
    });

    const { basicInfo, formData, skills, actions } = dm.form;

    const refs = useChoiceRefs(campaignId, basicInfo.data.race);

    const entries = basicInfo.data.classes ?? [];

    const heroClassMode = classMode.enabled && entries.some((e) => e.classId);

    const openSpells = useOpenSpellPicks(refs, formData, heroClassMode);

    const { board, ledger, background } = useDmQuizChoices({
        campaignId,
        refs,
        form: {
            data: formData,
            set: actions.setFormData,
            setSkillLevel: skills.handlers.setSkillLevel,
        },
        classMode: { enabled: classMode.enabled, hero: heroClassMode },
        issues: { list: issues, clear: clearIssues },
    });

    useEffect(() => {
        live.current = { refs, openSpells };
    }, [refs, openSpells]);

    const setClasses = useClassEntriesField(basicInfo, classMode.byId);

    useFirstOption(
        entries[0]?.classId,
        classMode.enabled ? classMode.classes[0]?.id : undefined,
        (classId) => setClasses([{ classId, level: basicInfo.data.level || 1 }])
    );

    const [seenIssues, setSeenIssues] = useState(issues);

    if (seenIssues !== issues) {
        setSeenIssues(issues);

        if (issues.length > 0) dm.reveal(issueStep(board.combat, issues));
    }

    return { dm, classMode, setClasses, board, ledger, background };
}
