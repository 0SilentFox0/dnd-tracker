import { useState } from 'react';

import type { useStoryQuiz } from './useStoryQuiz';

import type { WfrpDraftIdentityInput } from '@/systems/wfrpcreation/api/draft';
import { resolveStoryIdentity } from '@/systems/wfrpcreation/rules/story/resolve';

export function useWfrpIdentityDraft({
    initialIdentity,
    story,
}: {
    initialIdentity?: WfrpDraftIdentityInput;
    story: ReturnType<typeof useStoryQuiz>;
}) {
    const [identity, setIdentity] = useState<WfrpDraftIdentityInput>(
        initialIdentity ?? { name: '' }
    );

    const [opened] = useState(identity);

    const [bgTouched, setBgTouched] = useState(false);

    const [applied, setApplied] = useState({
        answers: story.answers,
        goals: [] as string[],
    });

    const composed = story.compose();

    /** Returns the identity to submit: the state holds it only after the next render */
    const applyStory = () => {
        if (applied.answers === story.answers) return identity;

        const next = resolveStoryIdentity({
            identity,
            composed,
            bgTouched,
            quizGoals: applied.goals,
        });

        setApplied({ answers: story.answers, goals: next.quizGoals });
        setIdentity(next.identity);

        return next.identity;
    };

    const view = {
        values: identity,
        set: (patch: Partial<WfrpDraftIdentityInput>) => {
            if ('background' in patch) setBgTouched(true);

            setIdentity((prev) => ({ ...prev, ...patch }));
        },
        quiz: {
            truncated: composed.truncated,
            canReplace:
                bgTouched &&
                !!composed.background &&
                composed.background !== (identity.background ?? ''),
            replace: () => {
                setIdentity((prev) => ({
                    ...prev,
                    background: composed.background,
                }));
                setBgTouched(false);
            },
        },
    };

    return { identity, edited: identity !== opened, view, applyStory };
}
