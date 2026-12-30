import { useMemo } from 'react';

import type { StoryAppearance } from './useStoryQuiz';

import { useTranslator } from '@/lib/i18n/react/use-translator';
import {
    type AppearanceProfile,
    rollAppearance,
} from '@/lib/utils/characters/story';
import type { Rng } from '@/lib/utils/common/rng';

/** The looks of a profile as the story quiz asks about them */
export function useStoryAppearance(
    appearance: AppearanceProfile | undefined,
    rng: Rng
): StoryAppearance | undefined {
    const t = useTranslator('heroColours');

    return useMemo(
        () =>
            appearance && {
                key: JSON.stringify(appearance),
                text: (id) => {
                    if (
                        id !== 'age' &&
                        id !== 'height' &&
                        id !== 'eyes' &&
                        id !== 'hair'
                    )
                        return undefined;

                    const { value } = rollAppearance(appearance, id, rng);

                    if (id === 'eyes') return t(`colours.${value}`);

                    return id === 'hair' ? t(`hairColours.${value}`) : value;
                },
            },
        [appearance, rng, t]
    );
}
