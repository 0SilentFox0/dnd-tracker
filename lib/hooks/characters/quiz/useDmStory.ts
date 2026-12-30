import type { useCharacterForm } from '@/lib/hooks/characters/editor/useCharacterForm';
import { useHeroStory } from '@/lib/hooks/characters/story/useHeroStory';

/** The story step over the form of the DM quiz */
export function useDmStory(form: ReturnType<typeof useCharacterForm>) {
    const { background, goals } = form.basicInfo.data;

    const story = useHeroStory({
        value: { background, goals },
        onChange: (patch) =>
            form.actions.setFormData((prev) => ({
                ...prev,
                basicInfo: { ...prev.basicInfo, ...patch },
            })),
    });

    return {
        ...story,
        /** There is story work that leaving would lose */
        started: !!background?.trim() || !!goals?.length || story.quiz.answered,
    };
}
