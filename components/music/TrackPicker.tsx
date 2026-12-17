'use client';

import { type ReactNode, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Pause, Play, Search } from 'lucide-react';

import { AUDIO_SKIN } from '@/components/audio/hud-skin';
import { HudButton } from '@/components/hud';
import { Input } from '@/components/ui/input';
import { SEARCH_DEBOUNCE_MS, useDebouncedValue } from '@/lib/hooks/common';
import { useTrackPreview, useTracks } from '@/lib/hooks/music';
import { cn } from '@/lib/utils';
import {
    filterTracks,
    groupTracks,
    trackGroupLabel,
    trackLabelOf,
} from '@/lib/utils/audio/playlist-groups';

function Row({
    selected,
    onClick,
    children,
}: {
    selected: boolean;
    onClick(): void;
    children: ReactNode;
}) {
    return (
        <HudButton
            type="button"
            aria-pressed={selected}
            onClick={onClick}
            className={cn(
                AUDIO_SKIN.row,
                'block w-full',
                selected && AUDIO_SKIN.rowCurrent
            )}
        >
            {children}
        </HudButton>
    );
}

export function TrackPicker({
    campaignId,
    value,
    onChange,
    listClassName,
}: {
    campaignId: string;
    value: string | undefined;
    onChange(trackId: string | undefined): void;
    listClassName?: string;
}) {
    const t = useTranslations('music.trackPicker');

    const tList = useTranslations('music.list');

    const tRoot = useTranslations();

    const preview = useTrackPreview();

    const { data: tracks = [] } = useTracks(campaignId);

    const [query, setQuery] = useState('');

    const debouncedQuery = useDebouncedValue(query, SEARCH_DEBOUNCE_MS);

    const groups = groupTracks(
        filterTracks(tracks, { query: debouncedQuery, group: null, kind: null })
    );

    return (
        <div className="space-y-2">
            <div className="relative flex items-center">
                <Search
                    aria-hidden
                    className="pointer-events-none absolute left-3 size-4 text-hud-muted"
                />
                <Input
                    type="search"
                    aria-label={t('search')}
                    placeholder={t('search')}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    className={AUDIO_SKIN.field}
                />
            </div>
            <div
                className={cn(
                    'max-h-56 overflow-y-auto rounded-sm border border-hud-rule',
                    listClassName
                )}
            >
                <Row
                    selected={value === undefined}
                    onClick={() => onChange(undefined)}
                >
                    {t('none')}
                </Row>
                {groups.map((group) => (
                    <div key={group.name}>
                        <p className={AUDIO_SKIN.group}>
                            {trackGroupLabel(tRoot, group.name)}
                        </p>
                        {group.tracks.map((track) => (
                            <div
                                key={track.id}
                                className={cn(
                                    'flex items-center gap-1',
                                    AUDIO_SKIN.separator
                                )}
                            >
                                <HudButton
                                    type="button"
                                    aria-label={`${preview.playingId === track.id ? tList('pause') : tList('play')}: ${track.title}`}
                                    aria-pressed={
                                        preview.playingId === track.id
                                    }
                                    className={cn(
                                        AUDIO_SKIN.edit,
                                        preview.failedId === track.id &&
                                            'text-destructive'
                                    )}
                                    title={
                                        preview.failedId === track.id
                                            ? tList('playFailed')
                                            : undefined
                                    }
                                    onClick={() => preview.toggle(track)}
                                >
                                    {preview.playingId === track.id ? (
                                        <Pause className="size-4" />
                                    ) : (
                                        <Play className="size-4" />
                                    )}
                                </HudButton>
                                <div className="min-w-0 flex-1">
                                    <Row
                                        selected={value === track.id}
                                        onClick={() => onChange(track.id)}
                                    >
                                        {trackLabelOf(track)}
                                    </Row>
                                </div>
                            </div>
                        ))}
                    </div>
                ))}
            </div>
        </div>
    );
}
