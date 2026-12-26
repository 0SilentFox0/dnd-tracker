'use client';

import { useTranslations } from 'next-intl';
import { Clock, FileAudio, Youtube } from 'lucide-react';

import { TrackDuration } from '../TrackDuration';

import { trackFormatOfUrl } from '@/lib/utils/audio/track-file';
import { trackLink } from '@/lib/utils/audio/track-link';
import type { CampaignTrack } from '@/types/media/audio';

export function TrackMeta({
    track,
    failed,
    tour,
    onDuration,
}: {
    track: CampaignTrack;
    failed: boolean;
    tour: boolean;
    onDuration?(sec: number): void;
}) {
    const t = useTranslations('music.list');

    const href = trackLink(track);

    const kind =
        track.kind === 'youtube'
            ? 'YouTube'
            : (trackFormatOfUrl(track.url)?.toUpperCase() ?? t('fileKind'));

    const SourceIcon = track.kind === 'youtube' ? Youtube : FileAudio;

    return (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-hud-muted">
            <span className="flex items-center gap-1">
                <Clock aria-hidden className="size-4" />
                <TrackDuration
                    track={track}
                    onDuration={onDuration && ((_, sec) => onDuration(sec))}
                />
            </span>
            <span aria-hidden>·</span>
            {href ? (
                <a
                    href={href}
                    data-tour={tour ? 'music.source' : undefined}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="flex items-center gap-1 hover:text-hud-bone"
                >
                    <SourceIcon aria-hidden className="size-4" />
                    {kind}
                </a>
            ) : (
                <span className="flex items-center gap-1">
                    <SourceIcon aria-hidden className="size-4" />
                    {kind}
                </span>
            )}
            {failed && (
                <span role="alert" className="text-hud-danger">
                    {t('playFailed')}
                </span>
            )}
        </div>
    );
}
