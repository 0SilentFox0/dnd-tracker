'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';

import type { ChoiceRefsView } from '@/systems/d20/hooks/hero/useChoiceRefs';
import type { ChoiceHero } from '@/systems/d20/rules/choices/hero';
import {
    boardError,
    type BoardItem,
    boardItems,
    boardPicks,
    scoresWithPicks,
    withBoardPicks,
} from '@/systems/d20/rules/quiz/board';
import type { ChoiceIssue, ChoicesState } from '@/systems/d20/types/choices';
import type { ChoicePick } from '@/types/characters/picks';

interface UseQuizBoardInput {
    refs: ChoiceRefsView;
    state: { data: ChoicesState; set: (next: ChoicesState) => void };
    hero: ChoiceHero;
    issues?: readonly ChoiceIssue[];
}

const NO_ISSUES: readonly ChoiceIssue[] = [];

export function useQuizBoard({
    refs,
    state,
    hero,
    issues = NO_ISSUES,
}: UseQuizBoardInput) {
    const t = useTranslations('choices');

    const { data, set } = state;

    const { level, classMode } = hero;

    const origin = t('editor.originFeat');

    const items = useMemo(
        () => boardItems(data, refs, { level, classMode }, { origin }),
        [data, refs, level, classMode, origin]
    );

    const { scores } = hero;

    const finalScores = useMemo(
        () => scoresWithPicks(data, refs, { level, classMode, scores }),
        [data, refs, level, classMode, scores]
    );

    return {
        ...items,
        finalScores,
        ready: refs.ready,
        refs,
        hero,
        data,
        picksOf: (item: BoardItem) => boardPicks(data, item),
        errorOf: (item: BoardItem) => boardError(issues, item, items.choices),
        pick: (item: BoardItem, list: ChoicePick[]) =>
            set(withBoardPicks(data, item, list)),
    };
}

export type QuizBoardView = ReturnType<typeof useQuizBoard>;
