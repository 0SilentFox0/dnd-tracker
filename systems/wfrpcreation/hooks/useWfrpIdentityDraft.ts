import { useState } from 'react';

import { type StoryQuizView, useStoryIdentity } from '@/lib/hooks/systems-kit';
import type { WfrpDraftIdentityInput } from '@/systems/wfrpcreation/api/draft';
import { WFRP_DRAFT_GOALS_MAX } from '@/systems/wfrpcreation/rules/limits';

export function useWfrpIdentityDraft({
    initialIdentity,
    story,
}: {
    initialIdentity?: WfrpDraftIdentityInput;
    story: StoryQuizView;
}) {
    const [identity, setIdentity] = useState<WfrpDraftIdentityInput>(
        initialIdentity ?? { name: '' }
    );

    const [opened] = useState(identity);

    const { values, set, quiz, apply } =
        useStoryIdentity<WfrpDraftIdentityInput>({
            story,
            value: identity,
            onChange: (patch) => setIdentity((prev) => ({ ...prev, ...patch })),
            goalsMax: WFRP_DRAFT_GOALS_MAX,
        });

    const view = {
        values,
        // the story fields go through the hook, it remembers a hand-typed biography
        set: (patch: Partial<WfrpDraftIdentityInput>) => {
            const { background, goals, ...rest } = patch;

            if ('background' in patch) set({ background });

            if ('goals' in patch) set({ goals });

            setIdentity((prev) => ({ ...prev, ...rest }));
        },
        quiz,
    };

    return { identity, edited: identity !== opened, view, applyStory: apply };
}
