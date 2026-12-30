'use client';

import { type FormEvent, useState } from 'react';
import { useTranslations } from 'next-intl';

import { useEscape } from '@/lib/hooks/common';
import type { CharacterQuizView, HeroStory } from '@/lib/hooks/systems-kit';
import type { usePlayerDraftForm } from '@/systems/d20/hooks/hero/draft/usePlayerDraftForm';
import type { ChoiceRefsView } from '@/systems/d20/hooks/hero/useChoiceRefs';
import { type BoardItem, issueStep } from '@/systems/d20/rules/quiz/board';
import type { PlayerQuizValues } from '@/systems/d20/rules/quiz/player-quiz';

const BOARD_QUESTIONS = new Set(['combat', 'choices']);

/** Sends the draft, or shows what keeps it from being sent and leads there */
export function usePlayerQuizSubmit({
    draft: { submit, reveal },
    quiz,
    refs,
    combat,
    story,
    noRaces,
}: {
    draft: ReturnType<typeof usePlayerDraftForm>;
    quiz: CharacterQuizView<PlayerQuizValues>;
    refs: ChoiceRefsView;
    combat: readonly BoardItem[];
    story: HeroStory;
    noRaces: boolean;
}) {
    const t = useTranslations('characters.draft');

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
            else quiz.goTo(issueStep(combat, submit.choiceIssues));
        }
    }

    useEscape(reveal.rolling, reveal.skip, {
        target: 'window',
        observe: true,
    });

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

        submit.run(
            refs.ready ? refs : undefined,
            quiz.canCreate,
            story.identity.apply()
        );
    };

    return {
        revealed,
        blockedReason,
        footer: {
            error: (boardListed ? null : submit.error) ?? blocker,
            notice,
        },
        onSubmit,
    };
}
