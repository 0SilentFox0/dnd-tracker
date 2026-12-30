'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { StoryBiography } from '@/components/quiz/story/StoryBiography';
import { StoryBoard } from '@/components/quiz/story/StoryBoard';
import { StoryGoals } from '@/components/quiz/story/StoryGoals';
import type { HeroStory } from '@/lib/hooks/characters';

interface HeroStoryBoardProps {
    story: HeroStory;
    fade?: { spinning: boolean; settled: boolean };
    /** Buttons under the biography */
    children?: ReactNode;
}

/** The story step of a hero whose biography and goals live in its form */
export function HeroStoryBoard({
    story: { quiz, identity },
    fade,
    children,
}: HeroStoryBoardProps) {
    const t = useTranslations('characters.draft');

    return (
        <StoryBoard story={quiz} summary={identity.values.background}>
            <StoryBiography
                identity={identity}
                field={{
                    label: t('biography'),
                    placeholder: t('biographyPlaceholder'),
                }}
                fade={fade}
            >
                {children}
                <StoryGoals
                    goals={identity.values.goals ?? []}
                    onChange={(goals) => identity.set({ goals })}
                />
            </StoryBiography>
        </StoryBoard>
    );
}
