import { useState } from 'react';

import type { useStoryQuiz } from './useStoryQuiz';

import type { WfrpDraftIdentityInput } from '@/systems/wfrp/api/types';
import { WFRP_DRAFT_GOALS_MAX } from '@/systems/wfrp/rules/creation/story';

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

    const [bgTouched, setBgTouched] = useState(false);

    const [quizGoals, setQuizGoals] = useState<string[]>([]);

    const composed = story.compose();

    const applyStory = () => {
        const current = identity.goals ?? [];

        const kept = current.filter((g) => !quizGoals.includes(g.text));

        const fresh = composed.goals
            .filter((g) => !kept.some((x) => x.text === g.text))
            .slice(0, Math.max(0, WFRP_DRAFT_GOALS_MAX - kept.length));

        setQuizGoals(fresh.map((g) => g.text));
        setIdentity((prev) => ({
            ...prev,
            ...(!bgTouched &&
                composed.background !== (prev.background ?? '') && {
                    background: composed.background,
                }),
            ...((quizGoals.length > 0 || fresh.length > 0) && {
                goals: [...kept, ...fresh],
            }),
        }));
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

    return { identity, view, applyStory };
}
