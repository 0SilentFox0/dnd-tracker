import type { ComposedStory } from './compose';
import { WFRP_DRAFT_GOALS_MAX } from './types';

/** `quizGoals` are the goals the answers have already offered: one that is gone from the identity was removed by hand and stays removed */
export function resolveStoryIdentity<
    I extends Partial<Pick<ComposedStory, 'background' | 'goals'>>,
>({
    identity,
    composed,
    bgTouched,
    quizGoals,
}: {
    identity: I;
    composed: ComposedStory;
    bgTouched: boolean;
    quizGoals: string[];
}): { identity: I; quizGoals: string[] } {
    const goals = identity.goals ?? [];

    const kept = goals.filter((g) => !quizGoals.includes(g.text));

    const removed = composed.goals.filter(
        (g) =>
            quizGoals.includes(g.text) && !goals.some((x) => x.text === g.text)
    );

    const fresh = composed.goals
        .filter(
            (g) => !removed.includes(g) && !kept.some((x) => x.text === g.text)
        )
        .slice(0, Math.max(0, WFRP_DRAFT_GOALS_MAX - kept.length));

    return {
        identity: {
            ...identity,
            ...(!bgTouched &&
                composed.background !== (identity.background ?? '') && {
                    background: composed.background,
                }),
            ...((quizGoals.length > 0 || fresh.length > 0) && {
                goals: [...kept, ...fresh],
            }),
        },
        quizGoals: [...removed, ...fresh].map((g) => g.text),
    };
}
