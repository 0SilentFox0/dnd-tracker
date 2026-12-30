import { useStoryAppearance } from './useStoryAppearance';
import { type StoryFields, useStoryIdentity } from './useStoryIdentity';
import { type StoryRollKey, useStoryQuiz } from './useStoryQuiz';

import { MAX_GOALS } from '@/lib/constants/characters';
import { useRollReveal } from '@/lib/hooks/characters/play/useRollReveal';
import { useEscape } from '@/lib/hooks/common';
import { DEFAULT_APPEARANCE } from '@/lib/utils/characters/story';
import { cryptoRandom } from '@/lib/utils/common/dice';

/** The story step of a hero quiz over the biography and goals of its form */
export function useHeroStory({
    value,
    onChange,
}: {
    value: StoryFields;
    onChange(patch: StoryFields): void;
}) {
    const reveal = useRollReveal<StoryRollKey>();

    useEscape(reveal.rolling, reveal.skip, {
        target: 'window',
        observe: true,
    });

    const appearance = useStoryAppearance(DEFAULT_APPEARANCE, cryptoRandom);

    const quiz = useStoryQuiz({ rng: cryptoRandom, appearance, reveal });

    const identity = useStoryIdentity({
        story: quiz,
        value,
        onChange,
        goalsMax: MAX_GOALS,
    });

    return {
        quiz: { ...quiz, leave: () => void identity.apply() },
        identity,
        rolling: reveal.rolling,
        skip: reveal.skip,
    };
}

export type HeroStory = ReturnType<typeof useHeroStory>;
