'use client';

import { useTranslations } from 'next-intl';

import { TrackDuration } from '../TrackDuration';

import { trackFormatOfUrl } from '@/lib/utils/audio/track-file';
import { trackLink } from '@/lib/utils/audio/track-link';
import type { CampaignTrack } from '@/types/audio';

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

    const badge = 'rounded-sm bg-hud-field px-1.5 py-0.5';

    return (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-hud-muted">
            <TrackDuration
                track={track}
                onDuration={onDuration && ((_, sec) => onDuration(sec))}
            />
            {href ? (
                <a
                    href={href}
                    data-tour={tour ? 'music.source' : undefined}
                    target="_blank"
                    rel="noreferrer noopener"
                    className={`${badge} hover:text-hud-bone`}
                >
                    {kind}
                </a>
            ) : (
                <span className={badge}>{kind}</span>
            )}
            {failed && (
                <span role="alert" className="text-hud-danger">
                    {t('playFailed')}
                </span>
            )}
        </div>
    );
}
