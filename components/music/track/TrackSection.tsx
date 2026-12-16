'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowRight } from 'lucide-react';

import { TrackCategoryIcon } from '../TrackCategoryIcon';
import { TrackCollection } from './TrackCollection';

import { HudButton } from '@/components/hud';
import type { TrackViewMode } from '@/lib/utils/audio/track-view';
import type { CampaignTrack } from '@/types/audio';

export const SECTION_TRACK_LIMIT = 8;

export function TrackSection({
    name,
    label,
    tracks,
    view,
    onShowAll,
    renderTrack,
}: {
    name: string;
    label: string;
    tracks: CampaignTrack[];
    view: TrackViewMode;
    onShowAll(): void;
    renderTrack(track: CampaignTrack, index: number): ReactNode;
}) {
    const t = useTranslations('music.section');

    return (
        <section aria-label={label} className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
                <TrackCategoryIcon
                    name={name}
                    className="size-5 text-hud-muted"
                />
                <h2 className="hud-sc min-w-0 truncate text-lg text-hud-ink">
                    {label}
                </h2>
                <span className="text-sm text-hud-muted">
                    {t('count', { count: tracks.length })}
                </span>
                <HudButton
                    aria-label={t('showAllLabel', { name: label })}
                    onClick={onShowAll}
                    className="ml-auto flex items-center gap-1 rounded-lg px-3 text-sm text-hud-muted"
                >
                    {t('showAll')}
                    <ArrowRight className="size-4" />
                </HudButton>
            </div>
            <TrackCollection view={view}>
                {tracks.slice(0, SECTION_TRACK_LIMIT).map(renderTrack)}
            </TrackCollection>
        </section>
    );
}
