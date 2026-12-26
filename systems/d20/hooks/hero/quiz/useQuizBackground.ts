import type { ChoiceRefsView } from '@/systems/d20/hooks/hero/useChoiceRefs';
import { withBackground } from '@/systems/d20/rules/backgrounds/selection';
import type { ChoicesState } from '@/systems/d20/types/choices';

/** The background question of both quizzes: the picked one, the feat it brings and the options */
export function useQuizBackground(
    refs: ChoiceRefsView,
    state: { data: ChoicesState; set: (next: ChoicesState) => void }
) {
    const id = state.data.backgroundId ?? '';

    const picked = refs.backgroundsById?.[id];

    return {
        id,
        name: id ? picked?.name : '',
        feat: picked?.originFeatId
            ? (refs.featsById[picked.originFeatId] ?? null)
            : null,
        options: Object.values(refs.backgroundsById ?? {}),
        pick: (next: string) => state.set(withBackground(state.data, next || null)),
    };
}

export type QuizBackgroundView = ReturnType<typeof useQuizBackground>;
