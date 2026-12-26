'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { ChevronDown } from 'lucide-react';

import { TrackCategoryIcon } from '../TrackCategoryIcon';
import { TrackCollection } from './TrackCollection';
import { TrackSectionHeader } from './TrackSectionHeader';

import { HudButton } from '@/components/hud';
import type { CampaignTrack } from '@/types/media/audio';

export const SECTION_TRACK_LIMIT = 8;

export function TrackSection({
    name,
    label,
    tracks,
    onShowAll,
    renderTrack,
}: {
    name: string;
    label: string;
    tracks: CampaignTrack[];
    onShowAll(): void;
    renderTrack(track: CampaignTrack, index: number): ReactNode;
}) {
    const t = useTranslations('music.section');

    return (
        <section aria-label={label} className="flex flex-col gap-4">
            <TrackSectionHeader
                icon={<TrackCategoryIcon name={name} className="size-6" />}
                title={label}
                count={tracks.length}
                trailing={
                    <HudButton
                        aria-label={t('showAllLabel', { name: label })}
                        onClick={onShowAll}
                        className="flex h-10 items-center gap-2 rounded-lg bg-hud-field px-4 text-base text-hud-ink ring-1 ring-hud-accent-2 hover:ring-hud-accent"
                    >
                        {t('showAll')}
                        <ChevronDown aria-hidden className="size-4" />
                    </HudButton>
                }
            />
            <TrackCollection>
                {tracks.slice(0, SECTION_TRACK_LIMIT).map(renderTrack)}
            </TrackCollection>
        </section>
    );
}
