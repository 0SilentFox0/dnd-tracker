import { useMemo } from 'react';

import { type StoryAppearance, useTranslator } from '@/lib/hooks/systems-kit';
import type { Rng } from '@/lib/utils/common/rng';
import type { SpeciesProfile } from '@/systems/wfrpcreation/rules';
import { rollAppearance } from '@/systems/wfrpcreation/rules/appearance';

/** The looks of a species as the story quiz asks about them */
export function useStoryAppearance(
    appearance: SpeciesProfile['appearance'],
    rng: Rng
): StoryAppearance | undefined {
    const tc = useTranslator('wfrpCreation');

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

                    if (id === 'eyes') return tc(`story.colours.${value}`);

                    return id === 'hair'
                        ? tc(`story.hairColours.${value}`)
                        : value;
                },
            },
        [appearance, rng, tc]
    );
}
