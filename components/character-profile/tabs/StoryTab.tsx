'use client';

import { useTranslations } from 'next-intl';

import { useProfile } from '../ProfileContext';
import { BiographyText } from '../story/BiographyText';
import { GoalList } from '../story/GoalList';
import { PlayerNotes } from '../story/PlayerNotes';
import { StoryChapters } from '../story/StoryChapters';
import { TokenList } from '../tokens/TokenList';

import { HudSection } from '@/components/hud/form';
import { useGoalEditor } from '@/lib/hooks/characters';

export function StoryTab() {
    const profile = useProfile();

    const { sheet, campaignId } = profile;

    const goals = useGoalEditor(profile);

    const t = useTranslations('characterProfile.story');

    return (
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-8">
            <div className="lg:order-2">
                <GoalList editor={goals} />
                <TokenList />
                {sheet.viewer.isOwner && <PlayerNotes />}
            </div>
            <div className="lg:order-1">
                <HudSection panel title={t('biography')}>
                    {sheet.story.biography ? (
                        <BiographyText text={sheet.story.biography} />
                    ) : (
                        <p className="text-sm text-hud-muted">
                            {t('noBiography')}
                        </p>
                    )}
                </HudSection>
                <StoryChapters
                    chapters={sheet.story.chapters}
                    campaignId={campaignId}
                />
            </div>
        </div>
    );
}
