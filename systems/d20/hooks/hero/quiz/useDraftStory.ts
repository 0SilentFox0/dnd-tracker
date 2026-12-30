import { useHeroStory } from '@/lib/hooks/systems-kit';
import type { usePlayerDraftForm } from '@/systems/d20/hooks/hero/draft/usePlayerDraftForm';

/** The story step over the draft of a player */
export function useDraftStory(
    form: ReturnType<typeof usePlayerDraftForm>['form']
) {
    const { background, goals } = form.values;

    return useHeroStory({
        value: { background, goals },
        onChange: (patch) => {
            if ('background' in patch)
                form.set('background', patch.background);

            if ('goals' in patch) form.set('goals', patch.goals);
        },
    });
}
